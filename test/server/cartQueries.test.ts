import { describe, it, expect, beforeEach } from 'vitest'
import { sql } from 'drizzle-orm'
import { addCartLines } from '~~/server/utils/cartMerge'
import { findCart, findCartToOrder } from '~~/server/utils/cartQueries'
import {
  createTestDb,
  seedUserCartAndProducts,
  TEST_CART_ID,
  TEST_USER_ID,
  type TestDb
} from './testDb'

let db: TestDb

const add = (productId: number) =>
  addCartLines(db, { cartId: TEST_CART_ID, lines: [{ productId, quantity: 1 }] })

beforeEach(async () => {
  db = await createTestDb()
  await seedUserCartAndProducts(db, 40)
  // Two indexes can find a cart's lines, and the database picks one. Only the
  // unique one, which lists them by product id, is left here, so a query
  // without a sort always fails these tests.
  await db.run(sql`DROP INDEX cart_items_cart_id_idx`)
})

describe.each([
  ['findCart', findCart],
  ['findCartToOrder', findCartToOrder]
])('%s', (_name, find) => {
  it('lists the products in the order they were first added', async () => {
    for (const productId of [30, 5, 20, 2]) await add(productId)
    await add(5) // more of a product already there keeps its place

    const cart = await find(db, TEST_USER_ID)
    expect(cart!.items.map(({ productId, quantity }) => [productId, quantity])).toEqual([
      [30, 1],
      [5, 2],
      [20, 1],
      [2, 1]
    ])
  })
})
