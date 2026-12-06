import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { addAddress, addCustomer, addProducts, openShop, type Browser, type Shop } from './harness'

let shop: Shop
let customer: Browser
let other: Browser

interface CartAnswer {
  items: Array<{
    id: number
    productId: number
    quantity: number
    product: Record<string, unknown>
  }>
}
const cart = async (browser = customer) => (await browser.get<CartAnswer>('/api/cart')).body.items
const quantities = async (browser = customer) =>
  Object.fromEntries((await cart(browser)).map((line) => [line.productId, line.quantity]))

beforeEach(async () => {
  shop = await openShop()
  await addProducts(shop.db, 5)
  await shop.db.update(schema.products).set({ stock: 0 }).where(eq(schema.products.id, 5))
  customer = shop.browser()
  await customer.signInAs(await addCustomer(shop.db))
  other = shop.browser()
  await other.signInAs(await addCustomer(shop.db, { email: 'alt@example.com' }))
})

// Background work (emails) finishes inside its own test.
afterEach(() => shop.settle())

describe('the cart', () => {
  it('needs a signed-in customer', async () => {
    const guest = shop.browser()
    expect((await guest.get('/api/cart')).status).toBe(401)
    expect((await guest.post('/api/cart', { productId: 1 })).status).toBe(401)
    expect((await guest.post('/api/cart/sync', { items: [] })).status).toBe(401)
  })

  it('starts empty, and adds to the quantity of a product already in it, up to the maximum', async () => {
    expect(await cart()).toEqual([])
    expect((await customer.post('/api/cart', { productId: 1, quantity: 2 })).status).toBe(200)
    await customer.post('/api/cart', { productId: 1 })
    await customer.post('/api/cart', { productId: 2, quantity: CART_MAX_QUANTITY })
    await customer.post('/api/cart', { productId: 2, quantity: 5 })
    expect(await quantities()).toEqual({ 1: 3, 2: CART_MAX_QUANTITY })
  })

  it("shows each line's product without its long description", async () => {
    await shop.db.update(schema.products).set({ description: 'Un text foarte lung' })
    await customer.post('/api/cart', { productId: 1 })
    const [line] = await cart()
    expect(line!.product).toMatchObject({ id: 1, name: 'Produs 1', price: 10 })
    expect(line!.product).not.toHaveProperty('description')
  })

  it('refuses an unknown product, one out of stock, and a quantity out of range', async () => {
    let answer = await customer.post('/api/cart', { productId: 999 })
    expect([answer.status, answer.body.message]).toEqual([404, 'Produsul nu exista.'])
    answer = await customer.post('/api/cart', { productId: 5 })
    expect([answer.status, answer.body.message]).toEqual([
      409,
      'Produsul "Produs 5" nu este disponibil.'
    ])
    expect((await customer.post('/api/cart', { productId: 1, quantity: 0 })).status).toBe(400)
    expect(
      (await customer.post('/api/cart', { productId: 1, quantity: CART_MAX_QUANTITY + 1 })).status
    ).toBe(400)
    expect(await cart()).toEqual([])
  })

  it("changes and removes the customer's own lines only", async () => {
    await customer.post('/api/cart', { productId: 1 })
    await other.post('/api/cart', { productId: 2 })
    const [mine] = await cart()
    const [theirs] = await cart(other)

    expect((await customer.patch(`/api/cart/${mine!.id}`, { quantity: 4 })).status).toBe(200)
    expect((await customer.patch(`/api/cart/${mine!.id}`, { quantity: 0 })).status).toBe(400)
    let answer = await customer.patch(`/api/cart/${theirs!.id}`, { quantity: 9 })
    expect([answer.status, answer.body.message]).toEqual([404, 'Produsul nu mai este in cos.'])
    answer = await customer.delete(`/api/cart/${theirs!.id}`)
    expect(answer.status).toBe(404)
    expect(await quantities(other)).toEqual({ 2: 1 })

    expect((await customer.delete(`/api/cart/${mine!.id}`)).status).toBe(200)
    expect((await customer.delete(`/api/cart/${mine!.id}`)).status).toBe(404)
    expect(await cart()).toEqual([])
  })
})

describe('the guest cart at sign-in', () => {
  const token = 'a'.repeat(32)

  it('adds it once for its id, and keeps only valid lines of existing products', async () => {
    const items = [
      { productId: 1, quantity: 2 },
      { productId: 999, quantity: 1 }, // deleted from the catalog since
      { productId: 'x', quantity: 1 }, // damaged in the browser
      { productId: 2, quantity: -3 }
    ]
    expect((await customer.post('/api/cart/sync', { items, token })).status).toBe(200)
    expect((await customer.post('/api/cart/sync', { items, token })).status).toBe(200)
    expect(await quantities()).toEqual({ 1: 2 })

    await customer.post('/api/cart/sync', {
      items: [{ productId: 1, quantity: 1 }],
      token: 'b'.repeat(32)
    })
    await customer.post('/api/cart/sync', { items: [{ productId: 1, quantity: 1 }] }) // a page without ids
    expect(await quantities()).toEqual({ 1: 4 })
  })

  it('answers an empty or damaged body without adding anything', async () => {
    expect((await customer.post('/api/cart/sync', {})).status).toBe(200)
    expect((await customer.post('/api/cart/sync', { items: 'nope' })).status).toBe(200)
    expect(await cart()).toEqual([])
  })
})

describe('"Comanda din nou"', () => {
  let orderId: number

  beforeEach(async () => {
    const customerId = (await shop.db.query.users.findFirst({
      where: eq(schema.users.email, 'ana@example.com')
    }))!.id
    const addressId = await addAddress(shop.db, customerId)
    await customer.post('/api/cart', { productId: 1, quantity: 2 })
    await customer.post('/api/cart', { productId: 2 })
    await customer.post('/api/orders', {
      shippingMethod: 'courier',
      paymentMethod: 'transfer',
      shippingAddressId: addressId,
      billingSameAsShipping: true,
      termsAccepted: true
    })
    orderId = (await shop.db.query.orders.findFirst())!.id
  })

  it("lists the order's products and adds the chosen ones, replacing the cart if asked", async () => {
    const review = await customer.get<{ lines: Array<{ productId: number; available: boolean }> }>(
      `/api/user/orders/${orderId}/reorder`
    )
    expect(review.body.lines.map((l) => [l.productId, l.available])).toEqual([
      [1, true],
      [2, true]
    ])

    await customer.post('/api/cart', { productId: 3 })
    expect(
      (await customer.post(`/api/user/orders/${orderId}/reorder`, { productIds: [1] })).status
    ).toBe(200)
    expect(await quantities()).toEqual({ 1: 2, 3: 1 })
    await customer.post(`/api/user/orders/${orderId}/reorder`, { replace: true })
    expect(await quantities()).toEqual({ 1: 2, 2: 1 })
  })

  it("refuses another customer's order", async () => {
    expect((await other.get(`/api/user/orders/${orderId}/reorder`)).status).toBe(404)
    const answer = await other.post(`/api/user/orders/${orderId}/reorder`, {})
    expect([answer.status, answer.body.message]).toEqual([404, 'Comanda nu a fost gasita.'])
    expect(await cart(other)).toEqual([])
  })
})

describe('favorites', () => {
  it('saves a product once, and gives its id', async () => {
    const first = await customer.post('/api/favorites', { productId: 1 })
    const second = await customer.post('/api/favorites', { productId: 1 })
    expect(first.status).toBe(200)
    expect(second.body.id).toBe(first.body.id)
    expect((await customer.get<unknown[]>('/api/favorites')).body).toHaveLength(1)
  })

  it('refuses a product that no longer exists', async () => {
    const answer = await customer.post('/api/favorites', { productId: 999 })
    expect([answer.status, answer.body.message]).toEqual([404, 'Produsul nu a fost gasit.'])
  })

  it("removes the customer's own favorite only", async () => {
    const mine = await customer.post('/api/favorites', { productId: 1 })
    const theirs = await other.post('/api/favorites', { productId: 2 })
    await customer.delete(`/api/favorites/${theirs.body.id}`)
    expect((await other.get<unknown[]>('/api/favorites')).body).toHaveLength(1)
    await customer.delete(`/api/favorites/${mine.body.id}`)
    expect((await customer.get<unknown[]>('/api/favorites')).body).toHaveLength(0)
  })
})
