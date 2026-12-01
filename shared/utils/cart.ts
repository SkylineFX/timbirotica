import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

export interface CartLine {
  productId: number
  quantity: number
}

/** One line per product, with the quantities of its repeated lines added up. */
export function combineCartLines(lines: readonly CartLine[]): CartLine[] {
  const quantities = new Map<number, number>()
  for (const { productId, quantity } of lines) {
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity)
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }))
}

/**
 * The quantity to apply when a cart line's quantity field reports `value`, or
 * null to do nothing. Nothing happens for an emptied field (Number(undefined)
 * is NaN) or for the quantity the line already has: the field reports its value
 * again on every blur. 0 or less means remove the line; anything else is a
 * whole number capped at the cart maximum.
 */
export function nextCartQuantity(value: number, current: number): number | null {
  if (!Number.isFinite(value)) return null
  const quantity = value <= 0 ? 0 : Math.min(Math.floor(value), CART_MAX_QUANTITY)
  return quantity === current ? null : quantity
}

/**
 * Whether two carts hold the same products in the same quantities, rows of one
 * product added up. The checkout compares the cart on screen with the cart
 * read back from the server just before ordering.
 */
export function sameCartQuantities(a: readonly CartLine[], b: readonly CartLine[]): boolean {
  const totals = (lines: readonly CartLine[]) =>
    lines.reduce(
      (sum, line) => sum.set(line.productId, (sum.get(line.productId) ?? 0) + line.quantity),
      new Map<number, number>()
    )
  const x = totals(a)
  const y = totals(b)
  return x.size === y.size && [...x].every(([productId, quantity]) => y.get(productId) === quantity)
}

/** A change to an account's cart that was never sent, because the account changed first. */
export class CartChangeNotSentError extends Error {
  override name = 'CartChangeNotSentError'
}

/**
 * What to tell a signed-in customer when adding products failed. With no
 * answer at all (the limit, a dropped connection), they may still have been
 * saved, and adding them again would count them twice.
 */
export function cartAddFailureText(error: unknown): string | undefined {
  if (error instanceof CartChangeNotSentError) {
    return 'Contul s-a schimbat, iar produsele nu au fost adaugate.'
  }
  const failure = fetchFailure(error)
  return failure.answered
    ? failure.message
    : 'Serverul nu a raspuns. Verifica cosul inainte sa adaugi din nou.'
}
