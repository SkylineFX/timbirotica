import { describe, it, expect, beforeEach, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import type { CartLine } from '~~/shared/utils/cart'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import {
  addCartLines,
  addGuestCart,
  buildProductLookups,
  buildCartAdds,
  PRODUCT_IDS_PER_LOOKUP,
  CART_ITEMS_PER_INSERT
} from '~~/server/utils/cartMerge'
import {
  createTestDb,
  seedUserCartAndProducts,
  boundParameterCount,
  D1_MAX_BOUND_PARAMETERS,
  TEST_CART_ID,
  type TestDb
} from './testDb'

// Runs the queries that add to a cart against an in-memory SQLite database built
// from server/db/schema.ts, with foreign keys on as in D1.
const PRODUCT_COUNT = 300

let db: TestDb

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i)

const cartLines = async () => {
  const rows = await db
    .select()
    .from(schema.cartItems)
    .where(eq(schema.cartItems.cartId, TEST_CART_ID))
  return new Map(rows.map((r) => [r.productId, r.quantity]))
}

const add = (lines: CartLine[]) => addCartLines(db, { cartId: TEST_CART_ID, lines })

beforeEach(async () => {
  db = await createTestDb()
  await seedUserCartAndProducts(db, PRODUCT_COUNT)
  // The account's cart already holds products 1..5 (quantity 1) and product 6 near the maximum.
  await db
    .insert(schema.cartItems)
    .values([
      ...range(1, 5).map((productId) => ({ cartId: TEST_CART_ID, productId, quantity: 1 })),
      { cartId: TEST_CART_ID, productId: 6, quantity: CART_MAX_QUANTITY - 1 }
    ])
})

describe('buildProductLookups', () => {
  it('finds the existing products among many ids, within the D1 parameter limit', async () => {
    const ids = [...range(1, 240), ...range(990_001, 990_010)]
    const lookups = buildProductLookups(db, ids)

    expect(lookups).toHaveLength(Math.ceil(ids.length / PRODUCT_IDS_PER_LOOKUP))
    for (const lookup of lookups) {
      expect(boundParameterCount(lookup)).toBeLessThanOrEqual(D1_MAX_BOUND_PARAMETERS)
    }

    const [first, ...rest] = lookups
    const found = (await db.batch([first!, ...rest])).flat().map((p) => p.id)
    expect(found.sort((a, b) => a - b)).toEqual(range(1, 240))
  })

  it('builds no query for no ids', () => {
    expect(buildProductLookups(db, [])).toEqual([])
  })
})

describe('adding to the cart', () => {
  it('merges a 200-product guest cart into an existing cart', async () => {
    const incoming = [
      ...range(1, 200).map((productId) => ({ productId, quantity: 2 })),
      { productId: 6, quantity: 5 }, // pushes product 6 past the maximum
      { productId: 150, quantity: 3 } // a second line for the same product
    ]

    const adds = buildCartAdds(db, { cartId: TEST_CART_ID, lines: incoming })
    expect(adds).toHaveLength(Math.ceil(200 / CART_ITEMS_PER_INSERT))
    for (const statement of adds) {
      expect(boundParameterCount(statement)).toBeLessThanOrEqual(D1_MAX_BOUND_PARAMETERS)
    }

    await add(incoming)

    const lines = await cartLines()
    expect(lines.size).toBe(200)
    expect(lines.get(1)).toBe(3) // 1 already in the cart + 2
    expect(lines.get(6)).toBe(CART_MAX_QUANTITY) // capped
    expect(lines.get(150)).toBe(5) // 2 + 3
    expect(lines.get(200)).toBe(2)
  })

  it('adds up repeated lines of one product', async () => {
    await add([
      { productId: 7, quantity: 2 },
      { productId: 7, quantity: 3 }
    ])
    expect((await cartLines()).get(7)).toBe(5)
  })

  it('writes one row for a product, however often a request repeats it', async () => {
    const repeated = Array.from({ length: 30_000 }, () => ({ productId: 7, quantity: 1 }))

    const adds = buildCartAdds(db, { cartId: TEST_CART_ID, lines: repeated })
    expect(adds).toHaveLength(1)
    // One row (cart, product, quantity) and the maximum.
    expect(boundParameterCount(adds[0])).toBe(4)

    await add(repeated)
    expect((await cartLines()).get(7)).toBe(CART_MAX_QUANTITY)
  })

  it('caps a new line and an existing one at the maximum', async () => {
    await add([
      { productId: 7, quantity: CART_MAX_QUANTITY + 1 },
      { productId: 6, quantity: 2 }
    ])
    const lines = await cartLines()
    expect(lines.get(7)).toBe(CART_MAX_QUANTITY)
    expect(lines.get(6)).toBe(CART_MAX_QUANTITY)
  })

  it('keeps the row of a product already in the cart and leaves the other products alone', async () => {
    const rowsOf = () => db.select().from(schema.cartItems).orderBy(schema.cartItems.id)
    const before = await rowsOf()

    await add([{ productId: 2, quantity: 4 }])

    expect(await rowsOf()).toEqual(
      before.map((row) => (row.productId === 2 ? { ...row, quantity: 5 } : row))
    )
  })

  it('changes nothing when one line fails', async () => {
    const before = await cartLines()
    const incoming = [
      ...range(1, 100).map((productId) => ({ productId, quantity: 2 })),
      { productId: 999_999, quantity: 1 } // unknown product: foreign key fails in the last insert
    ]

    await expect(add(incoming)).rejects.toThrow()

    expect(await cartLines()).toEqual(before)
  })

  it('does nothing for no lines', async () => {
    const before = await cartLines()
    await add([])
    expect(await cartLines()).toEqual(before)
  })
})

describe('two adds at the same moment', () => {
  // Adds used to read the cart, then save. Two that both read before either
  // saved made two rows, or the second overwrote the first. Now nothing is
  // read first, so the result can't depend on their order.
  const both = () =>
    Promise.all([add([{ productId: 10, quantity: 1 }]), add([{ productId: 10, quantity: 1 }])])

  const rowsOfProduct10 = () =>
    db.select().from(schema.cartItems).where(eq(schema.cartItems.productId, 10))

  it('make one row with both quantities', async () => {
    await both()
    expect((await rowsOfProduct10()).map((row) => row.quantity)).toEqual([2])
  })

  it('both count for a product already in the cart', async () => {
    await add([{ productId: 10, quantity: 1 }])
    await both()
    expect((await rowsOfProduct10()).map((row) => row.quantity)).toEqual([3])
  })

  it('send only the statement that saves, with no read before it', async () => {
    const execute = vi.spyOn(db.$client, 'execute')
    const batch = vi.spyOn(db.$client, 'batch')

    await add([{ productId: 10, quantity: 1 }])

    expect(execute).not.toHaveBeenCalled()
    expect(batch).toHaveBeenCalledTimes(1)
    expect(batch.mock.calls[0]![0]).toHaveLength(1)
  })

  it('can never leave two rows of one product, whatever the code does', async () => {
    const insert = () =>
      db.insert(schema.cartItems).values({ cartId: TEST_CART_ID, productId: 10, quantity: 1 })
    await insert()
    await expect(insert()).rejects.toThrow()
    expect(await rowsOfProduct10()).toHaveLength(1)
  })
})

describe('a guest cart sent again', () => {
  const TOKEN = 'a'.repeat(32)
  const guestCart = [
    { productId: 1, quantity: 2 },
    { productId: 10, quantity: 3 }
  ]
  const sendGuestCart = (token?: string, lines: CartLine[] = guestCart) =>
    addGuestCart(db, { cartId: TEST_CART_ID, lines, token })

  it('is added once with the same id (a lost answer, a reload)', async () => {
    await sendGuestCart(TOKEN)
    await sendGuestCart(TOKEN)
    const lines = await cartLines()
    expect(lines.get(1)).toBe(3)
    expect(lines.get(10)).toBe(3)
  })

  it('is added once when both copies are sent at the same moment', async () => {
    await Promise.all([sendGuestCart(TOKEN), sendGuestCart(TOKEN)])
    expect((await cartLines()).get(10)).toBe(3)
  })

  it('is added again with another id (a new guest cart)', async () => {
    await sendGuestCart(TOKEN)
    await sendGuestCart('b'.repeat(32))
    expect((await cartLines()).get(10)).toBe(6)
  })

  it('is added every time without an id (a page from before ids)', async () => {
    await sendGuestCart()
    await sendGuestCart()
    expect((await cartLines()).get(10)).toBe(6)
  })

  it('still fails, saving nothing and keeping its id free, when a line fails', async () => {
    const before = await cartLines()
    const broken = [...guestCart, { productId: 999_999, quantity: 1 }] // unknown product

    await expect(sendGuestCart(TOKEN, broken)).rejects.toThrow()
    expect(await cartLines()).toEqual(before)

    await sendGuestCart(TOKEN)
    expect((await cartLines()).get(10)).toBe(3)
  })
})
