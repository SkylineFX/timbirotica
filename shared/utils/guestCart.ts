import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { combineCartLines, type CartLine } from '~~/shared/utils/cart'
import { newClientToken } from '~~/shared/utils/clientToken'

// A guest's cart is saved in the browser, and every tab shares that one copy.
// Each change reads it, changes it and saves it again, so a tab that was opened
// earlier can't replace it with the older cart on its screen.

/** Where the guest cart is saved in localStorage. */
export const GUEST_CART_KEY = 'guest-cart'

/** Where the id of the guest cart being sent is saved, until the shop answers. */
export const GUEST_CART_SENDING_KEY = 'guest-cart-sending'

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

// The last move of the guest cart to an account's cart in this tab.
let lastMove: Promise<void> = Promise.resolve()

/**
 * Sends the saved guest cart to the signed-in account's cart, with the id the
 * shop adds it once for (see sendingToken), then takes what was sent out of
 * it. If sending fails, it stays saved.
 *
 * Moves in this tab run one at a time, also when the account changes between
 * them: each one reads the saved cart after the one before has taken its lines
 * out, so two accounts never get the same lines.
 */
export function moveGuestCart(
  send: (lines: CartLine[], token: string) => Promise<void>
): Promise<void> {
  const move = lastMove.then(async () => {
    const sent = readGuestCart().map(({ productId, quantity }) => ({ productId, quantity }))
    if (sent.length === 0) return
    const token = sendingToken(sent)
    await send(sent, token)
    saveGuestCart(withoutSentLines(readGuestCart(), sent))
    const sending = readSending()
    if (sending?.token === token) localStorage.removeItem(GUEST_CART_SENDING_KEY)
  })
  lastMove = move.catch(() => {})
  return move
}

/**
 * The id to send these lines with. The same products and quantities as a send
 * that got no answer (the answer was lost, or the page closed or reloaded
 * first) keep that send's id, so the shop adds them once, whichever tab or
 * page sends them again. Any other cart gets a new id, saved before sending.
 * If the browser refuses to save it, the cart is sent anyway: sent again, it
 * would count twice, as before ids.
 */
function sendingToken(lines: readonly CartLine[]): string {
  const cart = cartKey(lines)
  const last = readSending()
  if (last?.cart === cart) return last.token
  const token = newClientToken()
  try {
    localStorage.setItem(GUEST_CART_SENDING_KEY, JSON.stringify({ token, cart }))
  } catch {
    // Storage full or blocked.
  }
  return token
}

/** The guest cart being sent, as sendingToken saved it. */
function readSending(): { token: string; cart: string } | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(GUEST_CART_SENDING_KEY) ?? 'null')
    if (isRecord(saved) && typeof saved.token === 'string' && typeof saved.cart === 'string') {
      return { token: saved.token, cart: saved.cart }
    }
  } catch {
    // Damaged: as if nothing was being sent.
  }
  return undefined
}

/** The same text for the same products and quantities, in any order. */
function cartKey(lines: readonly CartLine[]): string {
  return combineCartLines(lines)
    .map(({ productId, quantity }) => `${productId}x${quantity}`)
    .sort()
    .join(',')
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
