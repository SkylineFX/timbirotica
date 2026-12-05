import { eq, inArray, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { combineCartLines, type CartLine } from '~~/shared/utils/cart'
import { splitIntoChunks } from '~~/shared/utils/chunk'

// D1 allows at most 100 bound parameters per query. These sizes keep each
// statement below that, with room to spare.

/** Product ids per `IN (...)` lookup. Each id is one parameter. */
export const PRODUCT_IDS_PER_LOOKUP = 90

/**
 * Cart lines per INSERT. Each line uses three parameters (cart, product,
 * quantity), and the maximum quantity is one more.
 */
export const CART_ITEMS_PER_INSERT = 30

type Db = LibSQLDatabase<typeof schema>

/**
 * Queries that find which of the given product ids exist, split to fit D1's
 * parameter limit. Run them in one `db.batch(...)` and flatten the results.
 */
export function buildProductLookups(db: Db, productIds: readonly number[]) {
  return splitIntoChunks(productIds, PRODUCT_IDS_PER_LOOKUP).map((ids) =>
    db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(inArray(schema.products.id, ids))
  )
}

/**
 * Writes that add products to a cart, split to fit D1's parameter limit. Run
 * them in one `db.batch(...)`, which is one transaction, so the cart never ends
 * up with only some of them.
 *
 * A product already in the cart gets the sum of both quantities, up to the
 * maximum. The database adds them in the statement that saves them, so nothing
 * needs to read the cart first, and two adds at the same moment (a phone and a
 * computer) both count. It needs the unique index on cart and product.
 *
 * Repeated products are combined first, so the number of writes depends on how
 * many products there are, not on how often a request repeats one.
 */
export function buildCartAdds(
  db: Db,
  { cartId, lines }: { cartId: number; lines: readonly CartLine[] }
) {
  const { cartItems } = schema
  return splitIntoChunks(combineCartLines(lines), CART_ITEMS_PER_INSERT).map((chunk) =>
    db
      .insert(cartItems)
      .values(
        chunk.map(({ productId, quantity }) => ({
          cartId,
          productId,
          quantity: Math.min(quantity, CART_MAX_QUANTITY)
        }))
      )
      .onConflictDoUpdate({
        target: [cartItems.cartId, cartItems.productId],
        set: {
          quantity: sql`min(${cartItems.quantity} + excluded.quantity, ${CART_MAX_QUANTITY})`
        }
      })
  )
}

/** Adds products to a cart: all of them, or none if one fails (see buildCartAdds). */
export async function addCartLines(
  db: Db,
  cart: { cartId: number; lines: readonly CartLine[] }
): Promise<void> {
  const [firstAdd, ...moreAdds] = buildCartAdds(db, cart)
  if (firstAdd) await db.batch([firstAdd, ...moreAdds])
}

/**
 * Writes that add a guest cart to an account's cart, to run in one
 * `db.batch(...)`: the guest cart's id, then the adds (see buildCartAdds). The
 * id is the table's primary key, so when this guest cart was already added, the
 * whole batch is refused and nothing is added again.
 */
export function buildGuestCartMove(
  db: Db,
  { cartId, lines, token }: { cartId: number; lines: readonly CartLine[]; token: string }
): [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]] {
  return [
    db.insert(schema.guestCartMoves).values({ token, cartId, createdAt: new Date() }),
    ...buildCartAdds(db, { cartId, lines })
  ]
}

/**
 * Adds a guest cart to an account's cart, once for each id the browser gave it.
 * The same guest cart sent again (its answer was lost, or the page reloaded
 * before it came) adds nothing. Without an id (a page from before ids), it is
 * added every time it is sent.
 */
export async function addGuestCart(
  db: Db,
  { cartId, lines, token }: { cartId: number; lines: readonly CartLine[]; token?: string }
): Promise<void> {
  if (!token) return addCartLines(db, { cartId, lines })
  try {
    await db.batch(buildGuestCartMove(db, { cartId, lines, token }))
  } catch (err) {
    const [added] = await db
      .select({ token: schema.guestCartMoves.token })
      .from(schema.guestCartMoves)
      .where(eq(schema.guestCartMoves.token, token))
      .catch(() => [])
    if (added) return
    throw err
  }
}
