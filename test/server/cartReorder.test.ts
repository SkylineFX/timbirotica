import { describe, it, expect, beforeEach, vi } from 'vitest'
import { eq, inArray } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { addCartLines } from '~~/server/utils/cartMerge'
import {
  planReorder,
  readReorderReview,
  reorderIntoCart,
  reviewReorder,
  type OrderLineToReview
} from '~~/server/utils/cartReorder'
import {
  createTestDb,
  seedUserCartAndProducts,
  boundParameterCount,
  D1_MAX_BOUND_PARAMETERS,
  TEST_CART_ID,
  TEST_USER_ID,
  type TestDb
} from './testDb'

// Runs "Comanda din nou" (server/utils/cartReorder.ts) against an in-memory
// SQLite database built from server/db/schema.ts, with foreign keys on as in D1.
const PRODUCT_COUNT = 300

let db: TestDb

const cartLines = async () => {
  const rows = await db
    .select()
    .from(schema.cartItems)
    .where(eq(schema.cartItems.cartId, TEST_CART_ID))
  return Object.fromEntries(rows.map((r) => [r.productId, r.quantity]))
}

const putInCart = (lines: Record<number, number>) =>
  db.insert(schema.cartItems).values(
    Object.entries(lines).map(([productId, quantity]) => ({
      cartId: TEST_CART_ID,
      productId: Number(productId),
      quantity
    }))
  )

const outOfStock = (...ids: number[]) =>
  db.update(schema.products).set({ stock: 0 }).where(inArray(schema.products.id, ids))

beforeEach(async () => {
  db = await createTestDb()
  await seedUserCartAndProducts(db, PRODUCT_COUNT)
})

describe('planReorder', () => {
  const products = [
    { id: 1, name: 'Pix', stock: 1 },
    { id: 2, name: 'Caiet', stock: 0 },
    { id: 3, name: 'Riglă', stock: 1 }
  ]

  it('keeps available products and names the others', () => {
    const plan = planReorder(
      [
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 1 },
        { productId: 9, quantity: 1 }
      ],
      products
    )
    expect(plan.available).toEqual([{ productId: 1, quantity: 2 }])
    expect(plan.skipped).toEqual(['Caiet', 'Produsul #9'])
  })

  it('combines repeated products into one line', () => {
    const plan = planReorder(
      [
        { productId: 3, quantity: 2 },
        { productId: 3, quantity: 5 },
        { productId: 2, quantity: 1 },
        { productId: 2, quantity: 1 }
      ],
      products
    )
    expect(plan.available).toEqual([{ productId: 3, quantity: 7 }])
    expect(plan.skipped).toEqual(['Caiet'])
  })
})

describe('reviewReorder', () => {
  const line = (changes: Partial<OrderLineToReview> = {}): OrderLineToReview => ({
    productId: 1,
    quantity: 2,
    priceAtBuy: 9.99,
    productName: 'Pix albastru',
    product: { name: 'Pix albastru', price: 9.99, stock: 3, images: ['/p/1.jpg', '/p/2.jpg'] },
    ...changes
  })

  it('ticks a product in stock with the name and price it had in the order', () => {
    expect(reviewReorder([line()])).toEqual([
      {
        productId: 1,
        quantity: 2,
        name: 'Pix albastru',
        image: '/p/1.jpg',
        price: 9.99,
        oldName: null,
        oldPrice: null,
        available: true,
        ticked: true
      }
    ])
  })

  it('leaves a product unticked when its name changed in any way', () => {
    const [review] = reviewReorder([
      line({ product: { name: 'Pix albastru ', price: 9.99, stock: 3, images: null } })
    ])
    expect(review).toMatchObject({
      name: 'Pix albastru ',
      oldName: 'Pix albastru',
      oldPrice: null,
      available: true,
      ticked: false
    })
  })

  it('leaves a product unticked when its price changed, comparing whole bani', () => {
    const [changed] = reviewReorder([
      line({ product: { name: 'Pix albastru', price: 10.49, stock: 3, images: null } })
    ])
    expect(changed).toMatchObject({ price: 10.49, oldPrice: 9.99, oldName: null, ticked: false })

    const [same] = reviewReorder([
      line({
        priceAtBuy: 0.1 + 0.2,
        product: { name: 'Pix albastru', price: 0.3, stock: 3, images: null }
      })
    ])
    expect(same).toMatchObject({ oldPrice: null, ticked: true })
  })

  it("can't choose a product that is out of stock, even an unchanged one", () => {
    const [review] = reviewReorder([
      line({ product: { name: 'Pix albastru', price: 9.99, stock: 0, images: null } })
    ])
    expect(review).toMatchObject({ oldName: null, oldPrice: null, available: false, ticked: false })
  })

  it('compares only price and stock for an order placed before names were saved', () => {
    const [review] = reviewReorder([
      line({
        productName: null,
        product: { name: 'Pix albastru 2027', price: 9.99, stock: 3, images: null }
      })
    ])
    expect(review).toMatchObject({ name: 'Pix albastru 2027', oldName: null, ticked: true })
  })

  it('shows a product that is no longer in the catalog as unavailable', () => {
    expect(
      reviewReorder([
        line({ product: null }),
        line({ productId: 2, productName: null, product: null })
      ])
    ).toMatchObject([
      {
        name: 'Pix albastru',
        price: null,
        image: null,
        oldName: null,
        oldPrice: null,
        available: false,
        ticked: false
      },
      { name: 'Produsul #2', available: false, ticked: false }
    ])
  })

  it("adds up a product's repeated lines", () => {
    const review = reviewReorder([line(), line({ productId: 2 }), line({ quantity: 5 })])
    expect(review.map(({ productId, quantity }) => ({ productId, quantity }))).toEqual([
      { productId: 1, quantity: 7 },
      { productId: 2, quantity: 2 }
    ])
  })
})

describe('readReorderReview', () => {
  it("compares the order's lines with today's products", async () => {
    await db.insert(schema.orders).values({
      id: 1,
      userId: TEST_USER_ID,
      orderNumber: 'TBR-TEST-1',
      total: 40,
      createdAt: new Date()
    })
    // The order_items_snapshot trigger saves each product's name as it is now.
    await db.insert(schema.orderItems).values(
      [1, 2, 3, 4].map((productId) => ({
        orderId: 1,
        productId,
        quantity: productId,
        priceAtBuy: 9.99
      }))
    )
    await db.update(schema.products).set({ name: 'Produs 2 nou' }).where(eq(schema.products.id, 2))
    await db.update(schema.products).set({ price: 12.5 }).where(eq(schema.products.id, 3))
    await outOfStock(4)

    const review = await readReorderReview(db, 1)

    expect(
      review.map(({ productId, quantity, name, oldName, oldPrice, available, ticked }) => ({
        productId,
        quantity,
        name,
        oldName,
        oldPrice,
        available,
        ticked
      }))
    ).toEqual([
      {
        productId: 1,
        quantity: 1,
        name: 'Produs 1',
        oldName: null,
        oldPrice: null,
        available: true,
        ticked: true
      },
      {
        productId: 2,
        quantity: 2,
        name: 'Produs 2 nou',
        oldName: 'Produs 2',
        oldPrice: null,
        available: true,
        ticked: false
      },
      {
        productId: 3,
        quantity: 3,
        name: 'Produs 3',
        oldName: null,
        oldPrice: 9.99,
        available: true,
        ticked: false
      },
      {
        productId: 4,
        quantity: 4,
        name: 'Produs 4',
        oldName: null,
        oldPrice: null,
        available: false,
        ticked: false
      }
    ])
    expect(await readReorderReview(db, 2)).toEqual([])
  })
})

describe('reorderIntoCart', () => {
  it('adds the order to the cart, summing quantities like "Adauga in cos"', async () => {
    await putInCart({ 1: 2, 5: 1 })
    const result = await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines: [
        { productId: 1, quantity: 3 },
        { productId: 2, quantity: 1 }
      ],
      replace: false
    })
    expect(result).toEqual({ added: 2, skipped: [] })
    expect(await cartLines()).toEqual({ 1: 5, 2: 1, 5: 1 })
  })

  it('counts an add from another device saved just before the reorder', async () => {
    await putInCart({ 1: 2 })
    // The reorder's first batch looks up the products and the second saves.
    // The other device's add comes between them, so a total worked out from a
    // cart read before the second batch would lose it.
    const batch = db.$client.batch.bind(db.$client)
    vi.spyOn(db.$client, 'batch')
      .mockImplementationOnce(batch)
      .mockImplementationOnce(async (...writes) => {
        await addCartLines(db, { cartId: TEST_CART_ID, lines: [{ productId: 1, quantity: 1 }] })
        return batch(...writes)
      })

    await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines: [{ productId: 1, quantity: 3 }],
      replace: false
    })

    expect(await cartLines()).toEqual({ 1: 6 })
  })

  it('caps a line at the cart maximum', async () => {
    await putInCart({ 1: CART_MAX_QUANTITY - 10 })
    await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines: [{ productId: 1, quantity: 20 }],
      replace: false
    })
    expect(await cartLines()).toEqual({ 1: CART_MAX_QUANTITY })
  })

  it('replaces the cart with the order when asked', async () => {
    await putInCart({ 1: 2, 5: 1 })
    const result = await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines: [
        { productId: 2, quantity: 4 },
        { productId: 1, quantity: 1 }
      ],
      replace: true
    })
    expect(result).toEqual({ added: 2, skipped: [] })
    expect(await cartLines()).toEqual({ 1: 1, 2: 4 })
  })

  it('skips out-of-stock products and reports their names', async () => {
    await outOfStock(2, 3)
    const result = await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines: [1, 2, 3].map((productId) => ({ productId, quantity: 1 })),
      replace: false
    })
    expect(result).toEqual({ added: 1, skipped: ['Produs 2', 'Produs 3'] })
    expect(await cartLines()).toEqual({ 1: 1 })
  })

  it('adds only the products the customer chose', async () => {
    await putInCart({ 7: 3 })
    const lines = [1, 2, 3].map((productId) => ({ productId, quantity: productId }))
    const result = await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines,
      replace: false,
      productIds: [3, 1, 9]
    })
    expect(result).toEqual({ added: 2, skipped: [] })
    expect(await cartLines()).toEqual({ 1: 1, 3: 3, 7: 3 })

    const none = await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines,
      replace: true,
      productIds: []
    })
    expect(none).toEqual({ added: 0, skipped: [] })
    expect(await cartLines()).toEqual({ 1: 1, 3: 3, 7: 3 })
  })

  it('leaves the cart as it was when nothing is available, even when replacing', async () => {
    await putInCart({ 7: 3 })
    await outOfStock(1, 2)
    const result = await reorderIntoCart(db, {
      cartId: TEST_CART_ID,
      lines: [
        { productId: 1, quantity: 1 },
        { productId: 2, quantity: 1 }
      ],
      replace: true
    })
    expect(result).toEqual({ added: 0, skipped: ['Produs 1', 'Produs 2'] })
    expect(await cartLines()).toEqual({ 7: 3 })
  })

  it(`handles a ${PRODUCT_COUNT}-line order in one write batch within D1's parameter limit`, async () => {
    await putInCart({ 1: 1, 2: 1 })
    const batch = vi.spyOn(db, 'batch')
    const lines = Array.from({ length: PRODUCT_COUNT }, (_, i) => ({
      productId: i + 1,
      quantity: 2
    }))
    for (const replace of [false, true]) {
      batch.mockClear()
      const result = await reorderIntoCart(db, { cartId: TEST_CART_ID, lines, replace })
      expect(result.added).toBe(PRODUCT_COUNT)
      // One batch for the product lookups and one for the writes.
      expect(batch).toHaveBeenCalledTimes(2)
      for (const [statements] of batch.mock.calls) {
        for (const statement of statements) {
          expect(boundParameterCount(statement)).toBeLessThanOrEqual(D1_MAX_BOUND_PARAMETERS)
        }
      }
    }
    const lastCart = await cartLines()
    expect(Object.keys(lastCart)).toHaveLength(PRODUCT_COUNT)
    expect(new Set(Object.values(lastCart))).toEqual(new Set([2]))
  })
})
