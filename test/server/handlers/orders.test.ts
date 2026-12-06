import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { count, eq } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { MAX_ORDERS_PER_HOUR } from '~~/shared/constants/order'
import { testRuntimeConfig } from './nuxtImports'
import {
  addAddress,
  addCompany,
  addCustomer,
  addProducts,
  openShop,
  renderedEmails,
  type Answer,
  type Browser,
  type Shop
} from './harness'

// Resend, replaced: what the shop sends is recorded, and nothing leaves.
const resendSends = vi.hoisted(() => [] as Array<{ to: string; subject: string }>)
vi.mock('resend', () => ({
  Resend: class {
    emails = {
      send: async (email: { to: string; subject: string }) => {
        resendSends.push(email)
        return { error: null }
      }
    }
  }
}))

let shop: Shop
let customer: Browser
let customerId: number
let addressId: number

const token = (n: number) => n.toString(16).padStart(32, '0')
const orderBody = (overrides: Record<string, unknown> = {}) => ({
  shippingMethod: 'courier',
  paymentMethod: 'transfer',
  shippingAddressId: addressId,
  billingSameAsShipping: true,
  termsAccepted: true,
  ...overrides
})
const addToCart = (productId: number, quantity: number) =>
  customer.post('/api/cart', { productId, quantity })
const orderCount = async () => (await shop.db.select({ n: count() }).from(schema.orders))[0]!.n
const cartLines = async () =>
  (await customer.get<{ items: unknown[] }>('/api/cart')).body.items.length
const emailsTo = (template: string) => renderedEmails.filter((e) => e.template === template)

beforeEach(async () => {
  shop = await openShop()
  testRuntimeConfig.resendApiKey = ''
  resendSends.length = 0
  await addProducts(shop.db, 40)
  customerId = await addCustomer(shop.db)
  addressId = await addAddress(shop.db, customerId)
  customer = shop.browser()
  await customer.signInAs(customerId)
})

// Background work (emails) finishes inside its own test.
afterEach(() => shop.settle())

describe('POST /api/orders', () => {
  it('saves the cart as an order, empties the cart and emails both sides', async () => {
    await addToCart(1, 2)
    await addToCart(2, 1)

    const answer = await customer.post('/api/orders', orderBody({ clientToken: token(1) }))
    expect(answer.status, JSON.stringify(answer.body)).toBe(200)
    const order = await shop.db.query.orders.findFirst({ with: { items: true } })
    expect(order).toMatchObject({
      orderNumber: answer.body.orderNumber,
      userId: customerId,
      status: 'processing',
      total: 60, // 30 lei of products and 30 lei of courier below 200 lei
      shippingCost: 30,
      vatRate: 21,
      clientToken: token(1)
    })
    expect(order!.items.map((i) => [i.productId, i.quantity, i.priceAtBuy, i.productName])).toEqual(
      [
        [1, 2, 10, 'Produs 1'],
        [2, 1, 10, 'Produs 2']
      ]
    )
    expect(JSON.parse(order!.shippingAddressSnapshot!)).toMatchObject({ street: 'Strada Lunga 1' })
    expect(await cartLines()).toBe(0)

    await shop.settle()
    expect(emailsTo('OrderConfirmation')).toHaveLength(1)
    expect(emailsTo('OrderAdminNotification')).toHaveLength(1)
    // No Resend key: nothing sent, so the confirmation isn't recorded.
    expect((await shop.db.query.orders.findFirst())!.confirmationSentAt).toBeNull()
  })

  it('records the confirmation once Resend takes it', async () => {
    testRuntimeConfig.resendApiKey = 're_test'
    await addToCart(1, 1)
    await customer.post('/api/orders', orderBody())
    await shop.settle()
    expect(resendSends.map((e) => e.to)).toEqual(
      expect.arrayContaining(['ana@example.com', 'admin-inbox@example.com'])
    )
    expect((await shop.db.query.orders.findFirst())!.confirmationSentAt).toBeInstanceOf(Date)
  })

  it('answers a repeated attempt with the order it saved, without saving or emailing again', async () => {
    await addToCart(1, 1)
    const first = await customer.post('/api/orders', orderBody({ clientToken: token(7) }))
    // The answer was lost: the cart is already empty when the attempt comes again.
    const again = await customer.post('/api/orders', orderBody({ clientToken: token(7) }))
    expect([again.status, again.body.orderNumber]).toEqual([200, first.body.orderNumber])

    await addToCart(2, 1) // a new cart meanwhile is not ordered by the repeat
    const later = await customer.post('/api/orders', orderBody({ clientToken: token(7) }))
    await shop.settle()
    expect([later.status, later.body.orderNumber]).toEqual([200, first.body.orderNumber])
    expect(await orderCount()).toBe(1)
    expect(await cartLines()).toBe(1)
    expect(emailsTo('OrderConfirmation')).toHaveLength(1)
  })

  // The order's batch is the only one the order handler runs. Holding it while
  // a second request goes through puts the two at the same moment every time.
  const whileSaving = (second: () => Promise<Answer>) => {
    const realBatch = shop.db.batch.bind(shop.db)
    const result: { answer?: Answer } = {}
    vi.spyOn(shop.db, 'batch').mockImplementationOnce(async (statements) => {
      result.answer = await second()
      return realBatch(statements)
    })
    return result
  }

  it('answers two copies of one attempt at the same moment with the one order', async () => {
    await addToCart(1, 1)
    const second = whileSaving(() =>
      customer.post('/api/orders', orderBody({ clientToken: token(9) }))
    )
    const first = await customer.post('/api/orders', orderBody({ clientToken: token(9) }))
    await shop.settle()

    expect([first.status, second.answer?.status]).toEqual([200, 200])
    expect(first.body.orderNumber).toBe(second.answer?.body.orderNumber)
    expect(await orderCount()).toBe(1)
    expect(emailsTo('OrderConfirmation')).toHaveLength(1)
  })

  it('orders a cart once when two tabs send it at the same moment', async () => {
    await addToCart(1, 1)
    const second = whileSaving(() =>
      customer.post('/api/orders', orderBody({ clientToken: token(11) }))
    )
    const first = await customer.post('/api/orders', orderBody({ clientToken: token(10) }))

    expect([second.answer?.status, first.status]).toEqual([200, 409])
    expect(first.body.message).toBe(
      'Comanda pentru acest cos a fost deja plasata. O gasesti in Comenzile mele.'
    )
    expect(await orderCount()).toBe(1)
  })

  it('counts money in whole bani, not by adding lei', async () => {
    await shop.db.update(schema.products).set({ price: 1.1 }).where(eq(schema.products.id, 1))
    await addToCart(1, 3)
    const companyId = await addCompany(shop.db, customerId)
    await customer.post(
      '/api/orders',
      orderBody({
        shippingMethod: 'pickup',
        shippingAddressId: null,
        billingSameAsShipping: false,
        billingAddressId: companyId
      })
    )
    const order = await shop.db.query.orders.findFirst({ with: { items: true } })
    // 1.1 * 3 is 3.3000000000000003 in lei.
    expect([order!.total, order!.items[0]!.priceAtBuy]).toEqual([3.3, 1.1])
  })

  it('refuses a damaged attempt id', async () => {
    await addToCart(1, 1)
    const answer = await customer.post('/api/orders', orderBody({ clientToken: 'not-a-token' }))
    expect([answer.status, answer.body.message]).toEqual([400, 'Date invalide.'])
  })

  it('needs a signed-in customer with a confirmed email', async () => {
    const guest = await shop.browser().post('/api/orders', orderBody())
    expect(guest.status).toBe(401)

    const unconfirmedId = await addCustomer(shop.db, { email: 'nou@example.com', verified: false })
    const unconfirmed = shop.browser()
    await unconfirmed.signInAs(unconfirmedId)
    const answer = await unconfirmed.post('/api/orders', orderBody())
    expect([answer.status, answer.body.message]).toEqual([
      403,
      'Trebuie sa confirmi adresa de email inainte de a plasa o comanda.'
    ])
  })

  it('refuses an empty cart', async () => {
    const answer = await customer.post('/api/orders', orderBody())
    expect([answer.status, answer.body.message]).toEqual([400, 'Cosul de cumparaturi este gol.'])
  })

  it(`refuses the order after ${MAX_ORDERS_PER_HOUR} orders in the last hour`, async () => {
    for (let i = 0; i < MAX_ORDERS_PER_HOUR; i++) {
      await addToCart(1, 1)
      expect((await customer.post('/api/orders', orderBody())).status).toBe(200)
    }
    await addToCart(1, 1)
    const answer = await customer.post('/api/orders', orderBody())
    expect(answer.status).toBe(429)
    expect(await orderCount()).toBe(MAX_ORDERS_PER_HOUR)
  })

  it('refuses a product out of stock, without a price, or with an invalid quantity, saving nothing', async () => {
    await addToCart(1, 1)
    await shop.db.update(schema.products).set({ stock: 0 }).where(eq(schema.products.id, 1))
    let answer = await customer.post('/api/orders', orderBody())
    expect([answer.status, answer.body.message]).toEqual([
      409,
      'Urmatoarele produse nu mai sunt disponibile: Produs 1.'
    ])

    await shop.db
      .update(schema.products)
      .set({ stock: 5, price: 0 })
      .where(eq(schema.products.id, 1))
    answer = await customer.post('/api/orders', orderBody())
    expect(answer.status).toBe(409)
    expect(answer.body.message).toMatch(/^Pretul nu este disponibil pentru: Produs 1\./)

    await shop.db.update(schema.products).set({ price: 10 }).where(eq(schema.products.id, 1))
    await shop.db.update(schema.cartItems).set({ quantity: 0 })
    answer = await customer.post('/api/orders', orderBody())
    expect(answer.status).toBe(400)
    expect(answer.body.message).toMatch(/^Cantitate invalida pentru: Produs 1\./)

    expect(await orderCount()).toBe(0)
  })

  it('refuses a price or cart that changed since the customer saw it', async () => {
    await addToCart(1, 2)
    let answer = await customer.post(
      '/api/orders',
      orderBody({ priceSnapshots: [{ productId: 1, price: 9.5, quantity: 2 }] })
    )
    expect([answer.status, answer.body.data]).toEqual([409, { priceChanged: true }])

    answer = await customer.post(
      '/api/orders',
      orderBody({ priceSnapshots: [{ productId: 1, price: 10, quantity: 1 }] })
    )
    expect([answer.status, answer.body.data]).toEqual([409, { cartChanged: true }])

    expect(await orderCount()).toBe(0)
    expect(await cartLines()).toBe(1)
  })

  it('checks only prices for a page from before quantities were sent', async () => {
    await addToCart(1, 2)
    const answer = await customer.post(
      '/api/orders',
      orderBody({ priceSnapshots: [{ productId: 1, price: 10 }] })
    )
    expect(answer.status).toBe(200)
  })

  it("refuses another customer's address or company", async () => {
    const otherId = await addCustomer(shop.db, { email: 'alt@example.com' })
    const theirAddress = await addAddress(shop.db, otherId, 'Strada Altcuiva 9')
    const theirCompany = await addCompany(shop.db, otherId)
    await addToCart(1, 1)

    let answer = await customer.post('/api/orders', orderBody({ shippingAddressId: theirAddress }))
    expect([answer.status, answer.body.message]).toEqual([
      404,
      'Adresa selectata nu a fost gasita.'
    ])
    answer = await customer.post(
      '/api/orders',
      orderBody({ billingSameAsShipping: false, billingAddressId: theirCompany })
    )
    expect([answer.status, answer.body.message]).toEqual([
      404,
      'Adresa de facturare selectata nu a fost gasita.'
    ])
    answer = await customer.post(
      '/api/orders',
      orderBody({ billingPersonalAddressId: theirAddress })
    )
    expect(answer.status).toBe(404)
    expect(await orderCount()).toBe(0)
  })

  it('asks for the address and company each kind of order needs', async () => {
    await addToCart(1, 1)
    let answer = await customer.post('/api/orders', orderBody({ shippingAddressId: null }))
    expect([answer.status, answer.body.message]).toEqual([400, 'Adresa este obligatorie.'])
    answer = await customer.post('/api/orders', orderBody({ billingSameAsShipping: false }))
    expect([answer.status, answer.body.message]).toEqual([
      400,
      'Datele de facturare sunt obligatorii.'
    ])

    // A pickup order billed to a company needs no personal address, and no courier fee.
    const companyId = await addCompany(shop.db, customerId)
    answer = await customer.post(
      '/api/orders',
      orderBody({
        shippingMethod: 'pickup',
        shippingAddressId: null,
        billingSameAsShipping: false,
        billingAddressId: companyId
      })
    )
    expect(answer.status).toBe(200)
    expect(await shop.db.query.orders.findFirst()).toMatchObject({ shippingCost: 0, total: 10 })
  })

  it('places an order of 40 different products within D1 limits', async () => {
    await customer.post('/api/cart/sync', {
      items: Array.from({ length: 40 }, (_, i) => ({ productId: i + 1, quantity: 1 }))
    })
    const answer = await customer.post('/api/orders', orderBody())
    expect(answer.status, JSON.stringify(answer.body)).toBe(200)
    const order = await shop.db.query.orders.findFirst({ with: { items: true } })
    expect(order!.items).toHaveLength(40)
    expect(order!.total).toBe(400) // free courier from 200 lei
  })
})

describe('order status changes', () => {
  let adminId: number
  let admin: Browser
  let orderId: number

  const place = async (shippingMethod = 'courier') => {
    await addToCart(1, 1)
    const body = shippingMethod === 'pickup' ? orderBody({ shippingMethod }) : orderBody()
    const answer = await customer.post('/api/orders', body)
    const order = await shop.db.query.orders.findFirst({
      where: eq(schema.orders.orderNumber, String(answer.body.orderNumber))
    })
    return order!.id
  }

  beforeEach(async () => {
    adminId = await addCustomer(shop.db, {
      email: 'admin@example.com',
      role: 'admin',
      firstName: 'Admin'
    })
    admin = shop.browser()
    await admin.signInAs(adminId)
    orderId = await place()
    await shop.settle()
    renderedEmails.length = 0
  })

  it('lets a customer cancel their own order in processing, and emails the admin', async () => {
    const answer = await customer.patch(`/api/user/orders/${orderId}`)
    expect([answer.status, answer.body.status]).toEqual([200, 'cancelled'])
    await shop.settle()
    expect(emailsTo('OrderNotice').map((e) => e.props.heading)).toEqual([
      'Comandă anulată de client'
    ])

    const again = await customer.patch(`/api/user/orders/${orderId}`)
    expect([again.status, again.body.message]).toEqual([
      400,
      'Doar comenzile in procesare pot fi anulate.'
    ])
  })

  it("refuses to cancel another customer's order", async () => {
    const otherId = await addCustomer(shop.db, { email: 'alt@example.com' })
    const other = shop.browser()
    await other.signInAs(otherId)
    const answer = await other.patch(`/api/user/orders/${orderId}`)
    expect(answer.status).toBe(404)
    expect((await shop.db.query.orders.findFirst())!.status).toBe('processing')
  })

  it("lets only an admin change an order's status", async () => {
    expect(
      (await shop.browser().patch(`/api/admin/orders/${orderId}`, { status: 'confirmed' })).status
    ).toBe(401)
    expect(
      (await customer.patch(`/api/admin/orders/${orderId}`, { status: 'confirmed' })).status
    ).toBe(403)
    expect((await shop.db.query.orders.findFirst())!.status).toBe('processing')
  })

  it('moves a courier order through its steps and emails the customer', async () => {
    expect(
      (await admin.patch(`/api/admin/orders/${orderId}`, { status: 'confirmed' })).status
    ).toBe(200)
    const ready = await admin.patch(`/api/admin/orders/${orderId}`, { status: 'ready' })
    expect([ready.status, ready.body.data]).toEqual([400, { status: 'confirmed' }])
    expect((await admin.patch(`/api/admin/orders/${orderId}`, { status: 'shipped' })).status).toBe(
      200
    )
    expect(
      (await admin.patch(`/api/admin/orders/${orderId}`, { status: 'completed' })).status
    ).toBe(200)
    await shop.settle()
    expect(emailsTo('OrderNotice').map((e) => e.props.heading)).toEqual([
      'Comanda ta a fost confirmată',
      'Comanda ta a fost expediată'
    ])
  })

  it('makes a pickup order ready for pickup, never shipped', async () => {
    const pickupId = await place('pickup')
    await admin.patch(`/api/admin/orders/${pickupId}`, { status: 'confirmed' })
    const shipped = await admin.patch(`/api/admin/orders/${pickupId}`, { status: 'shipped' })
    expect(shipped.status).toBe(400)
    expect((await admin.patch(`/api/admin/orders/${pickupId}`, { status: 'ready' })).status).toBe(
      200
    )
  })

  it("answers with the order's status when a change is no longer allowed", async () => {
    await customer.patch(`/api/user/orders/${orderId}`)
    const answer = await admin.patch(`/api/admin/orders/${orderId}`, { status: 'confirmed' })
    expect([answer.status, answer.body.data]).toEqual([400, { status: 'cancelled' }])
    expect((await admin.patch('/api/admin/orders/999', { status: 'confirmed' })).status).toBe(404)
  })

  it('sends the confirmation again for "Retrimite emailul", only for an admin', async () => {
    expect((await customer.post(`/api/admin/orders/${orderId}/confirmation`)).status).toBe(403)
    const withoutKey = await admin.post(`/api/admin/orders/${orderId}/confirmation`)
    expect([withoutKey.status, withoutKey.body.message]).toEqual([
      503,
      'Trimiterea emailurilor nu este configurata.'
    ])

    testRuntimeConfig.resendApiKey = 're_test'
    const sent = await admin.post(`/api/admin/orders/${orderId}/confirmation`)
    expect(sent.status).toBe(200)
    expect(resendSends.map((e) => e.subject)).toEqual([
      expect.stringContaining('Confirmare înregistrare comandă #')
    ])
    expect((await shop.db.query.orders.findFirst())!.confirmationSentAt).toBeInstanceOf(Date)
    expect((await admin.post('/api/admin/orders/999/confirmation')).status).toBe(404)
  })
})
