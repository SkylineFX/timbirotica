import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { combineCartLines, type CartLine } from '~~/shared/utils/cart'

// A guest's cart is saved in the browser, and every tab shares that one copy.
// Each change reads it, changes it and saves it again, so a tab that was opened
// earlier can't replace it with the older cart on its screen.

/** Where the guest cart is saved in localStorage. */
export const GUEST_CART_KEY = 'guest-cart'

/** A line of the guest cart. Its id is a temporary one (Date.now()). */
export interface GuestCartLine<Product = object> extends CartLine {
  id: number
  product: Product
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/**
 * The saved guest cart. Damaged data, or anything that isn't a list of lines,
 * reads as an empty cart, and a line without an id, product id, quantity or
 * product is left out. The product isn't checked field by field: it is saved
 * as the page that added it had it.
 */
export function readGuestCart<Product>(): GuestCartLine<Product>[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(GUEST_CART_KEY) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter(
      (line): line is GuestCartLine<Product> =>
        isRecord(line) &&
        typeof line.id === 'number' &&
        typeof line.productId === 'number' &&
        typeof line.quantity === 'number' &&
        isRecord(line.product)
    )
  } catch {
    return []
  }
}

/** Saves the guest cart. An empty one leaves nothing behind. Throws when the browser refuses to save. */
export function saveGuestCart(lines: readonly GuestCartLine<unknown>[]): void {
  if (lines.length > 0) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(lines))
  else localStorage.removeItem(GUEST_CART_KEY)
}

/**
 * The cart with a product added, up to the maximum the server applies to an
 * account's cart. A product already in it keeps its place.
 */
export function addGuestProduct<Product extends { id: number }>(
  lines: readonly GuestCartLine<Product>[],
  product: Product,
  quantity: number
): GuestCartLine<Product>[] {
  const existing = lines.find(({ productId }) => productId === product.id)
  const total = Math.min((existing?.quantity ?? 0) + quantity, CART_MAX_QUANTITY)
  if (!existing) {
    return [...lines, { id: Date.now(), productId: product.id, quantity: total, product }]
  }
  return lines.map((line) => (line === existing ? { ...line, quantity: total } : line))
}

/**
 * What is left of the guest cart once the lines in `sent` are in an account's
 * cart: normally nothing, or what another tab added while they were being sent.
 */
export function withoutSentLines<Line extends CartLine>(
  lines: readonly Line[],
  sent: readonly CartLine[]
): Line[] {
  const sentQuantities = new Map(
    combineCartLines(sent).map(({ productId, quantity }) => [productId, quantity])
  )
  return lines
    .map((line) => ({
      ...line,
      quantity: line.quantity - (sentQuantities.get(line.productId) ?? 0)
    }))
    .filter(({ quantity }) => quantity > 0)
}
