import { and, eq, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'
import { splitIntoChunks } from '~~/shared/utils/chunk'

/**
 * Order lines per INSERT statement. D1 allows at most 100 bound parameters per
 * query, and each order line uses 4 (the order id lookup, product, quantity and
 * price). 20 lines use 80, which leaves room for a column added later. The
 * product's name, SKU and photo use none: the order_items_snapshot trigger
 * (migration 0004) copies them inside the database.
 */
export const ORDER_ITEMS_PER_INSERT = 20

export interface OrderLineWrite {
  productId: number
  quantity: number
  priceAtBuy: number
}

/**
 * Build every write that places an order, to run in one `db.batch(...)` call:
 * the order row, its lines (split into statements that fit D1's parameter
 * limit, so an order can have any number of products) and clearing the cart.
 *
 * D1 and libsql run a batch as one transaction. Either everything is saved or
 * nothing is, so a failure can't leave an order without its lines.
 *
 * The lines find their order through its unique order number, because the new
 * order's id doesn't exist until the batch runs. As each line is inserted, the
 * database saves what its product is at that moment (the order_items_snapshot
 * trigger), in the same transaction.
 *
 * The order is saved only while its cart still holds products. Two submits of
 * the same cart at once (two tabs, a retry) both pass the handler's checks, but
 * D1 runs their batches one after the other: the second one finds the cart
 * already emptied, its user_id becomes NULL, the NOT NULL constraint fails and
 * the whole batch is rolled back. So a cart is ordered once. An order saved
 * with a client token already used is refused the same way (its unique index).
 */
export function buildOrderWrites(
  db: LibSQLDatabase<typeof schema>,
  {
    order,
    lines,
    cartId
  }: {
    // The VAT rate is required here although the column has a default: the
    // default is the rate of old orders, and a new order saves today's.
    order: typeof schema.orders.$inferInsert & { vatRate: number }
    lines: OrderLineWrite[]
    cartId: number
  }
): [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]] {
  if (lines.length === 0) {
    throw new Error('An order needs at least one line.')
  }

  const orderId = sql<number>`(select ${schema.orders.id} from ${schema.orders} where ${schema.orders.orderNumber} = ${order.orderNumber})`

  const lineInserts = splitIntoChunks(lines, ORDER_ITEMS_PER_INSERT).map((chunk) =>
    db.insert(schema.orderItems).values(chunk.map((line) => ({ ...line, orderId })))
  )

  const userIdWhileCartHasItems = sql<number>`(select ${order.userId} where exists (select 1 from ${schema.cartItems} where ${schema.cartItems.cartId} = ${cartId}))`

  return [
    db.insert(schema.orders).values({ ...order, userId: userIdWhileCartHasItems }),
    ...lineInserts,
    db.delete(schema.cartItems).where(eq(schema.cartItems.cartId, cartId))
  ]
}

/**
 * The order an account saved under a client token: the checkout's id for one
 * order attempt, sent again when the answer to that attempt was lost.
 */
export async function findOrderByClientToken(
  db: LibSQLDatabase<typeof schema>,
  { userId, clientToken }: { userId: number; clientToken: string }
): Promise<{ orderNumber: string } | undefined> {
  const [order] = await db
    .select({ orderNumber: schema.orders.orderNumber })
    .from(schema.orders)
    .where(and(eq(schema.orders.userId, userId), eq(schema.orders.clientToken, clientToken)))
    .limit(1)
  return order
}

/** Records that an order's confirmation email was sent (see orders.confirmation_sent_at). */
export function markConfirmationSent(
  db: LibSQLDatabase<typeof schema>,
  { orderNumber, sentAt }: { orderNumber: string; sentAt: Date }
) {
  return db
    .update(schema.orders)
    .set({ confirmationSentAt: sentAt })
    .where(eq(schema.orders.orderNumber, orderNumber))
}
