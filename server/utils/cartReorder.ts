import { asc, eq, inArray } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'
import { combineCartLines, type CartLine } from '~~/shared/utils/cart'
import { splitIntoChunks } from '~~/shared/utils/chunk'
import { toBani } from '~~/shared/utils/money'
import { PRODUCT_IDS_PER_LOOKUP, buildCartAdds } from './cartMerge'

// "Comanda din nou" first compares the order's products with today's
// (readReorderReview). When one has another name or price, or is out of stock,
// the page lets the customer choose; otherwise it adds them all at once.
//
// Adding puts the lines of a past order back into the cart in one request,
// whatever the size of the order: one product lookup batch and one write
// batch. A batch is one transaction, so the cart is never left half changed,
// and replacing the cart clears and refills it together.

type Db = LibSQLDatabase<typeof schema>

export interface ReorderResult {
  /** Products put in the cart. */
  added: number
  /** Names of products left out because they are unavailable or gone. */
  skipped: string[]
}

/** One product of a past order, compared with the product today. */
export interface ReorderReviewLine {
  productId: number
  /** The quantity in the order. */
  quantity: number
  /** Today's name, or the order's when the product is no longer in the catalog. */
  name: string
  /** Today's first photo. */
  image: string | null
  /** Today's price per unit, VAT included. Null when the product is gone. */
  price: number | null
  /** The name in the order, when it differs from today's. */
  oldName: string | null
  /** The price per unit in the order, when it differs from today's. */
  oldPrice: number | null
  /** In stock today. A product that isn't can't be chosen. */
  available: boolean
  /** Chosen at first: in stock, with the name and price it had in the order. */
  ticked: boolean
}

export interface OrderLineToReview {
  productId: number
  quantity: number
  priceAtBuy: number
  /** Null for orders placed before names were saved: then only price and stock count. */
  productName: string | null
  /** The product today, or null when it's no longer in the catalog. */
  product: { name: string; price: number; stock: number; images: string[] | null } | null
}

/**
 * Compares each product of an order with the product today, one line per
 * product (repeated lines add up; the first one's name and price count).
 */
export function reviewReorder(lines: readonly OrderLineToReview[]): ReorderReviewLine[] {
  const byProduct = new Map<number, ReorderReviewLine>()
  for (const line of lines) {
    const seen = byProduct.get(line.productId)
    if (seen) {
      seen.quantity += line.quantity
      continue
    }
    const { product } = line
    const oldName =
      product && line.productName !== null && line.productName !== product.name
        ? line.productName
        : null
    const oldPrice =
      product && toBani(line.priceAtBuy) !== toBani(product.price) ? line.priceAtBuy : null
    const available = (product?.stock ?? 0) > 0
    byProduct.set(line.productId, {
      productId: line.productId,
      quantity: line.quantity,
      name: product?.name ?? line.productName ?? `Produsul #${line.productId}`,
      image: product?.images?.[0] ?? null,
      price: product?.price ?? null,
      oldName,
      oldPrice,
      available,
      ticked: available && oldName === null && oldPrice === null
    })
  }
  return [...byProduct.values()]
}

/** Reads an order's lines and compares them with today's products (reviewReorder). */
export async function readReorderReview(db: Db, orderId: number): Promise<ReorderReviewLine[]> {
  const lines = await db
    .select({
      productId: schema.orderItems.productId,
      quantity: schema.orderItems.quantity,
      priceAtBuy: schema.orderItems.priceAtBuy,
      productName: schema.orderItems.productName,
      product: {
        name: schema.products.name,
        price: schema.products.price,
        stock: schema.products.stock,
        images: schema.products.images
      }
    })
    .from(schema.orderItems)
    .leftJoin(schema.products, eq(schema.products.id, schema.orderItems.productId))
    .where(eq(schema.orderItems.orderId, orderId))
    .orderBy(asc(schema.orderItems.id))
  return reviewReorder(lines)
}

/**
 * Splits an order's lines into the products that can go back into the cart and
 * the names of those that can't (out of stock, or no longer in the catalog).
 * Repeated products are combined into one line.
 */
export function planReorder(
  lines: readonly CartLine[],
  products: readonly { id: number; name: string; stock: number }[]
): { available: CartLine[]; skipped: string[] } {
  const productById = new Map(products.map((p) => [p.id, p]))
  const availableLines: CartLine[] = []
  const skipped = new Set<string>()
  for (const line of lines) {
    const product = productById.get(line.productId)
    if (product && product.stock > 0) availableLines.push(line)
    else skipped.add(product?.name ?? `Produsul #${line.productId}`)
  }
  return { available: combineCartLines(availableLines), skipped: [...skipped] }
}

/**
 * Puts the order lines into the cart: added to what is already there, or, with
 * `replace`, instead of it. With `productIds`, only the lines of those
 * products. Quantities add up as with "Adauga in cos" and are capped at the
 * cart maximum. When no product is available, the cart is left as it was, even
 * with `replace`.
 */
export async function reorderIntoCart(
  db: Db,
  {
    cartId,
    lines: orderLines,
    replace,
    productIds: chosenIds
  }: {
    cartId: number
    lines: readonly CartLine[]
    replace: boolean
    productIds?: readonly number[]
  }
): Promise<ReorderResult> {
  const chosen = chosenIds && new Set(chosenIds)
  const lines = chosen ? orderLines.filter((l) => chosen.has(l.productId)) : orderLines
  const productIds = [...new Set(lines.map((l) => l.productId))]
  const lookups = splitIntoChunks(productIds, PRODUCT_IDS_PER_LOOKUP).map((ids) =>
    db
      .select({ id: schema.products.id, name: schema.products.name, stock: schema.products.stock })
      .from(schema.products)
      .where(inArray(schema.products.id, ids))
  )
  const [firstLookup, ...moreLookups] = lookups
  const products = firstLookup ? (await db.batch([firstLookup, ...moreLookups])).flat() : []

  const { available, skipped } = planReorder(lines, products)
  if (available.length === 0) return { added: 0, skipped }

  const writes: BatchItem<'sqlite'>[] = []
  if (replace) writes.push(db.delete(schema.cartItems).where(eq(schema.cartItems.cartId, cartId)))
  writes.push(...buildCartAdds(db, { cartId, lines: available }))
  const [firstWrite, ...moreWrites] = writes
  await db.batch([firstWrite!, ...moreWrites])

  return { added: available.length, skipped }
}
