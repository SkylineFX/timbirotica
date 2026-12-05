import { describe, it, expect, beforeEach } from 'vitest'
import { asc, count, eq, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { splitIntoChunks } from '~~/shared/utils/chunk'
import {
  buildOrderWrites,
  findOrderByClientToken,
  markConfirmationSent,
  ORDER_ITEMS_PER_INSERT,
  type OrderLineWrite
} from '~~/server/utils/orderWrites'
import { orderLineView, ORDER_LINE_PRODUCT_COLUMNS } from '~~/server/utils/orderLines'
import {
  createTestDb,
  seedUserCartAndProducts,
  boundParameterCount,
  D1_MAX_BOUND_PARAMETERS,
  TEST_USER_ID,
  TEST_CART_ID,
  type TestDb
} from './testDb'

// Runs the real order writes against an in-memory SQLite database built from
// server/db/schema.ts, with foreign keys on as in D1.
const PRODUCT_COUNT = 60

let db: TestDb

const order = (orderNumber = 'TEST0001') => ({
  userId: TEST_USER_ID,
  orderNumber,
  total: 1,
  vatRate: 21,
  createdAt: new Date()
})

const linesFor = (n: number): OrderLineWrite[] =>
  Array.from({ length: n }, (_, i) => ({ productId: i + 1, quantity: 2, priceAtBuy: 9.99 }))

const rowCount = async (
  table: typeof schema.orders | typeof schema.orderItems | typeof schema.cartItems
) => (await db.select({ n: count() }).from(table))[0]!.n

beforeEach(async () => {
  db = await createTestDb()
  await seedUserCartAndProducts(db, PRODUCT_COUNT)
  const cartLines = Array.from({ length: PRODUCT_COUNT }, (_, i) => ({
    cartId: TEST_CART_ID,
    productId: i + 1,
    quantity: 2
  }))
  // 3 parameters per line: 30 of them fit D1's limit.
  for (const chunk of splitIntoChunks(cartLines, 30)) {
    await db.insert(schema.cartItems).values(chunk)
  }
})

describe('buildOrderWrites', () => {
  it('keeps every statement within the D1 limit of bound parameters', () => {
    const writes = buildOrderWrites(db, {
      order: order(),
      lines: linesFor(PRODUCT_COUNT),
      cartId: TEST_CART_ID
    })
    // order row + one insert per chunk of lines + cart clearing
    expect(writes).toHaveLength(1 + Math.ceil(PRODUCT_COUNT / ORDER_ITEMS_PER_INSERT) + 1)
    for (const write of writes) {
      expect(boundParameterCount(write)).toBeLessThanOrEqual(D1_MAX_BOUND_PARAMETERS)
    }
  })

  it(`saves an order with ${PRODUCT_COUNT} different products and clears the cart`, async () => {
    await db.batch(
      buildOrderWrites(db, { order: order(), lines: linesFor(PRODUCT_COUNT), cartId: TEST_CART_ID })
    )

    const saved = await db.query.orders.findFirst({
      where: eq(schema.orders.orderNumber, 'TEST0001'),
      with: { items: true }
    })
    expect(saved?.items).toHaveLength(PRODUCT_COUNT)
    expect(new Set(saved!.items.map((i) => i.productId)).size).toBe(PRODUCT_COUNT)
    expect(
      saved!.items.every(
        (i) => i.orderId === saved!.id && i.quantity === 2 && i.priceAtBuy === 9.99
      )
    ).toBe(true)
    expect(await rowCount(schema.cartItems)).toBe(0)
  })

  it('links the lines to the new order when other orders exist', async () => {
    await db.batch(
      buildOrderWrites(db, { order: order('FIRST001'), lines: linesFor(3), cartId: TEST_CART_ID })
    )
    // the customer fills the cart again for a new order
    await db.insert(schema.cartItems).values([
      { cartId: TEST_CART_ID, productId: 1, quantity: 2 },
      { cartId: TEST_CART_ID, productId: 2, quantity: 2 }
    ])
    await db.batch(
      buildOrderWrites(db, { order: order('SECOND01'), lines: linesFor(2), cartId: TEST_CART_ID })
    )

    const second = await db.query.orders.findFirst({
      where: eq(schema.orders.orderNumber, 'SECOND01'),
      with: { items: true }
    })
    expect(second?.items).toHaveLength(2)
    expect(await rowCount(schema.orderItems)).toBe(5)
  })

  it('orders a cart once when it is submitted twice', async () => {
    // Both requests read the full cart before either saves, as with two tabs or a retry.
    const first = buildOrderWrites(db, {
      order: order('FIRST001'),
      lines: linesFor(PRODUCT_COUNT),
      cartId: TEST_CART_ID
    })
    const second = buildOrderWrites(db, {
      order: order('SECOND01'),
      lines: linesFor(PRODUCT_COUNT),
      cartId: TEST_CART_ID
    })

    const results = await Promise.allSettled([db.batch(first), db.batch(second)])

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await rowCount(schema.orders)).toBe(1)
    expect(await rowCount(schema.orderItems)).toBe(PRODUCT_COUNT)
    expect(await rowCount(schema.cartItems)).toBe(0)
  })

  it('saves nothing when the cart was emptied meanwhile', async () => {
    await db.delete(schema.cartItems)

    await expect(
      db.batch(buildOrderWrites(db, { order: order(), lines: linesFor(2), cartId: TEST_CART_ID }))
    ).rejects.toThrow()

    expect(await rowCount(schema.orders)).toBe(0)
    expect(await rowCount(schema.orderItems)).toBe(0)
  })

  it('saves nothing when a line in a later chunk fails', async () => {
    const lines = linesFor(PRODUCT_COUNT)
    lines[PRODUCT_COUNT - 1] = { productId: 999_999, quantity: 1, priceAtBuy: 1 } // unknown product: foreign key fails

    await expect(
      db.batch(buildOrderWrites(db, { order: order(), lines, cartId: TEST_CART_ID }))
    ).rejects.toThrow()

    expect(await rowCount(schema.orders)).toBe(0)
    expect(await rowCount(schema.orderItems)).toBe(0)
    expect(await rowCount(schema.cartItems)).toBe(PRODUCT_COUNT)
  })

  it('saves nothing when the order number already exists', async () => {
    await db.batch(
      buildOrderWrites(db, { order: order('SAME0001'), lines: linesFor(2), cartId: TEST_CART_ID })
    )
    await db.insert(schema.cartItems).values({ cartId: TEST_CART_ID, productId: 1, quantity: 1 })

    await expect(
      db.batch(
        buildOrderWrites(db, { order: order('SAME0001'), lines: linesFor(1), cartId: TEST_CART_ID })
      )
    ).rejects.toThrow()

    expect(await rowCount(schema.orders)).toBe(1)
    expect(await rowCount(schema.orderItems)).toBe(2)
    expect(await rowCount(schema.cartItems)).toBe(1)
  })

  it('refuses to build an order without lines', () => {
    expect(() =>
      buildOrderWrites(db, { order: order(), lines: [], cartId: TEST_CART_ID })
    ).toThrow()
  })
})

describe('an order attempt sent again (client token)', () => {
  const TOKEN = 'c'.repeat(32)
  const placeOrder = (orderNumber: string, clientToken?: string) =>
    db.batch(
      buildOrderWrites(db, {
        order: { ...order(orderNumber), clientToken },
        lines: linesFor(2),
        cartId: TEST_CART_ID
      })
    )

  it('is found by its token, for its account only', async () => {
    await placeOrder('TOKEN001', TOKEN)
    await db.insert(schema.users).values({
      id: 2,
      firstName: 'Alt',
      email: 'alt@example.com',
      password: 'x',
      createdAt: new Date()
    })

    expect(await findOrderByClientToken(db, { userId: TEST_USER_ID, clientToken: TOKEN })).toEqual({
      orderNumber: 'TOKEN001'
    })
    expect(await findOrderByClientToken(db, { userId: 2, clientToken: TOKEN })).toBeUndefined()
    expect(
      await findOrderByClientToken(db, { userId: TEST_USER_ID, clientToken: 'd'.repeat(32) })
    ).toBeUndefined()
  })

  it('saves nothing when its token was already used, even with products in the cart', async () => {
    await placeOrder('TOKEN001', TOKEN)
    await db.insert(schema.cartItems).values({ cartId: TEST_CART_ID, productId: 1, quantity: 1 })

    await expect(placeOrder('TOKEN002', TOKEN)).rejects.toThrow()

    expect(await rowCount(schema.orders)).toBe(1)
    expect(await rowCount(schema.cartItems)).toBe(1)
  })

  it('lets many orders without a token be saved (pages from before tokens)', async () => {
    await placeOrder('NOTOKEN1')
    await db.insert(schema.cartItems).values({ cartId: TEST_CART_ID, productId: 1, quantity: 1 })
    await placeOrder('NOTOKEN2')

    expect(await rowCount(schema.orders)).toBe(2)
  })
})

describe('what an order keeps of its products', () => {
  const placeOrder = (
    lines: OrderLineWrite[],
    extra: Partial<typeof schema.orders.$inferInsert> = {}
  ) =>
    db.batch(buildOrderWrites(db, { order: { ...order(), ...extra }, lines, cartId: TEST_CART_ID }))

  // The lines as the order pages and the proforma downloads read them.
  const shownLines = async () =>
    (
      await db.query.orderItems.findMany({
        orderBy: [asc(schema.orderItems.id)],
        with: { product: { columns: ORDER_LINE_PRODUCT_COLUMNS } }
      })
    ).map(orderLineView)

  beforeEach(async () => {
    await db
      .update(schema.products)
      .set({
        name: 'Agenda EGO 2026',
        sku: 'EGOOFFICECH11',
        price: 45.5,
        images: ['/uploads/products/agenda-2026.jpg', '/uploads/products/agenda-2026-b.jpg']
      })
      .where(eq(schema.products.id, 1))
  })

  it('saves the name, code and first photo each product has when ordered', async () => {
    await placeOrder([
      { productId: 1, quantity: 2, priceAtBuy: 45.5 },
      { productId: 2, quantity: 1, priceAtBuy: 9.99 }
    ])

    const lines = await db.query.orderItems.findMany({ orderBy: [asc(schema.orderItems.id)] })
    expect(lines.map((line) => [line.productName, line.productSku, line.productImage])).toEqual([
      ['Agenda EGO 2026', 'EGOOFFICECH11', '/uploads/products/agenda-2026.jpg'],
      // A product without a code or photos keeps its name.
      ['Produs 2', null, null]
    ])
  })

  it('keeps showing them after the product is renamed, repriced, recoded, rephotographed or sold out', async () => {
    await placeOrder([{ productId: 1, quantity: 2, priceAtBuy: 45.5 }], { total: 91 })
    const before = await shownLines()

    await db
      .update(schema.products)
      .set({
        name: 'Agenda EGO 2027',
        slug: 'agenda-ego-2027',
        sku: 'EGOOFFICECH12',
        price: 49.9,
        images: ['/uploads/products/agenda-2027.jpg'],
        stock: 0
      })
      .where(eq(schema.products.id, 1))

    const after = await shownLines()
    expect(after).toEqual([{ ...before[0]!, link: '/c/toate/agenda-ego-2027' }])
    expect(after[0]).toMatchObject({
      name: 'Agenda EGO 2026',
      sku: 'EGOOFFICECH11',
      image: '/uploads/products/agenda-2026.jpg',
      priceAtBuy: 45.5,
      lineTotal: 91
    })
    const saved = await db.query.orders.findFirst()
    expect(saved?.total).toBe(91)
  })

  it('keeps them for a product deleted where foreign keys are off; D1 refuses the delete', async () => {
    await placeOrder([{ productId: 1, quantity: 1, priceAtBuy: 45.5 }])
    await db.delete(schema.cartItems)

    await expect(db.delete(schema.products).where(eq(schema.products.id, 1))).rejects.toThrow()

    await db.run(sql`PRAGMA foreign_keys = OFF`)
    await db.delete(schema.products).where(eq(schema.products.id, 1))
    expect(await shownLines()).toEqual([
      expect.objectContaining({ name: 'Agenda EGO 2026', link: null })
    ])
  })

  it('leaves a line saved with its own name as it is', async () => {
    await placeOrder([{ productId: 2, quantity: 1, priceAtBuy: 9.99 }])
    const saved = await db.query.orders.findFirst()
    await db.insert(schema.orderItems).values({
      orderId: saved!.id,
      productId: 1,
      quantity: 1,
      priceAtBuy: 45.5,
      productName: 'Denumire data de cod'
    })

    const line = await db.query.orderItems.findFirst({ where: eq(schema.orderItems.productId, 1) })
    expect([line?.productName, line?.productSku, line?.productImage]).toEqual([
      'Denumire data de cod',
      null,
      null
    ])
  })

  it('places the order with no photo when the photo list is broken', async () => {
    await db.run(sql`UPDATE products SET images = 'nu este JSON' WHERE id = 2`)
    await placeOrder([{ productId: 2, quantity: 1, priceAtBuy: 9.99 }])

    const line = await db.query.orderItems.findFirst()
    expect([line?.productName, line?.productImage]).toEqual(['Produs 2', null])
  })

  // Code that doesn't know the column saves 21: test/scripts/migrations.test.ts.
  it('saves the VAT rate the order was placed with', async () => {
    await placeOrder(linesFor(1), { vatRate: 19 })

    const saved = await db.query.orders.findFirst({ columns: { vatRate: true } })
    expect(saved?.vatRate).toBe(19)
  })

  it('saves them for every line of a 1000-line order, within D1 limits', async () => {
    const LARGE = 1000
    const now = new Date()
    const more = Array.from({ length: LARGE - PRODUCT_COUNT }, (_, i) => ({
      id: PRODUCT_COUNT + i + 1,
      name: `Produs ${PRODUCT_COUNT + i + 1}`,
      slug: `produs-${PRODUCT_COUNT + i + 1}`,
      price: 9.99,
      createdAt: now
    }))
    for (const chunk of splitIntoChunks(more, 10)) await db.insert(schema.products).values(chunk)
    const cartLines = more.map((p) => ({ cartId: TEST_CART_ID, productId: p.id, quantity: 2 }))
    for (const chunk of splitIntoChunks(cartLines, 30)) {
      await db.insert(schema.cartItems).values(chunk)
    }

    // The test database refuses any statement over D1's limits.
    await placeOrder(linesFor(LARGE))

    const lines = await db.query.orderItems.findMany({ orderBy: [asc(schema.orderItems.id)] })
    expect(lines).toHaveLength(LARGE)
    expect(lines.map((line) => line.productName)).toEqual([
      'Agenda EGO 2026',
      ...Array.from({ length: LARGE - 1 }, (_, i) => `Produs ${i + 2}`)
    ])
  })
})

describe('markConfirmationSent', () => {
  it('records the time on that order only, and an order starts without one', async () => {
    await db.batch(
      buildOrderWrites(db, { order: order('MAIL0001'), lines: linesFor(1), cartId: TEST_CART_ID })
    )
    await db.insert(schema.cartItems).values({ cartId: TEST_CART_ID, productId: 1, quantity: 1 })
    await db.batch(
      buildOrderWrites(db, { order: order('MAIL0002'), lines: linesFor(1), cartId: TEST_CART_ID })
    )

    const sentAt = new Date('2026-12-05T10:00:00Z')
    await markConfirmationSent(db, { orderNumber: 'MAIL0002', sentAt })

    const rows = await db
      .select({ orderNumber: schema.orders.orderNumber, sentAt: schema.orders.confirmationSentAt })
      .from(schema.orders)
      .orderBy(asc(schema.orders.id))
    expect(rows).toEqual([
      { orderNumber: 'MAIL0001', sentAt: null },
      { orderNumber: 'MAIL0002', sentAt }
    ])
  })
})
