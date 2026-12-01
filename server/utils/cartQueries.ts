import { eq } from 'drizzle-orm'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'

type Db = LibSQLDatabase<typeof schema>

// Both queries sort the cart's lines by row id, the order their products were
// first added in (adding more of a product keeps its row). Without a sort, the
// order depends on which index the database picks. An order saves its lines in
// this order, and the proforma and the emails follow it.

/** A user's cart, as the cart and the checkout show it. */
export function findCart(db: Db, userId: number) {
  return db.query.carts.findFirst({
    where: eq(schema.carts.userId, userId),
    with: {
      items: {
        orderBy: (items, { asc }) => [asc(items.id)],
        with: {
          product: {
            // The long description isn't shown in the cart.
            columns: { description: false },
            // The cart links each line to /c/<category slug>/<product slug>.
            with: { category: { columns: { slug: true } } }
          }
        }
      }
    }
  })
}

/**
 * A user's cart, with only the product columns an order needs: a large cart
 * would otherwise read every long description.
 */
export function findCartToOrder(db: Db, userId: number) {
  return db.query.carts.findFirst({
    where: eq(schema.carts.userId, userId),
    with: {
      items: {
        orderBy: (items, { asc }) => [asc(items.id)],
        with: {
          product: { columns: { name: true, price: true, stock: true } }
        }
      }
    }
  })
}
