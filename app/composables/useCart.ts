import { createAccountCart, type AccountCart } from '~~/shared/utils/accountCart'
import { nextCartQuantity } from '~~/shared/utils/cart'
import { fetchFailure } from '~~/shared/utils/fetchFailure'
import {
  addGuestProduct,
  readGuestCart,
  saveGuestCart,
  withoutSentLines,
  type GuestCartLine
} from '~~/shared/utils/guestCart'
import { fromBani, sumLines } from '~~/shared/utils/money'
import type { InternalApi } from 'nitropack/types'

/**
 * A product in the cart, as GET /api/cart sends it with each line. Product
 * listings and the product page send these fields and more, so their products
 * can be added as they are.
 */
export type CartProduct = InternalApi['/api/cart']['get']['items'][number]['product']

/** A cart line. A guest line's id is a temporary one (Date.now()). */
export type CartLine = GuestCartLine<CartProduct>

// The cart of the signed-in account (shared/utils/accountCart.ts), or null for
// a guest, whose cart is the one saved in the browser
// (shared/utils/guestCart.ts). plugins/account.client.ts sets it through
// openCart, so it stays null on the server. Shared by every useCart() caller
// in this browser.
let account: AccountCart | null = null

// How long a line's quantity must stay unchanged before it is sent, so a burst
// of clicks or a held +/- button is one request. Shopify's themes wait 300 ms;
// Baymard suggests 200-300 ms for a stepper.
const QUANTITY_SEND_DELAY_MS = 300

// The shortest time addToCart takes to resolve. The "Adauga in cos" buttons
// show their spinner and ignore clicks until it does, so a guest add (saved in
// the browser at once) or a quick server answer still shows the spinner, and a
// double click adds once, signed in or not. A double click's second click
// comes 100-300 ms after the first.
const ADD_MIN_BUSY_MS = 400

// How long a cart request waits for the server. The requests that change or
// read the whole cart run one at a time, so without a limit one that never
// answers (a dropped connection, a stuck Worker) would hold up all the others.
// Placing an order has no limit: giving up on one that was saved would invite
// a second order.
export const CART_REQUEST_TIMEOUT_MS = 15_000

/**
 * Saves the cart edits still waiting, and resolves when the server has
 * answered: false if a quantity change failed (the line is back at the quantity
 * the server holds, and a toast says so). Call it before ending the session: an
 * edit sent after logout is refused and lost.
 */
export const saveCartEdits = (options?: { keepalive?: boolean }): Promise<boolean> =>
  account?.saveEdits(options) ?? Promise.resolve(true)

export const useCart = () => {
  const cartItems = useState<CartLine[]>('cart-items', () => [])
  // Work on the whole cart is waiting or running (see accountCart.ts).
  const isLoading = useState<boolean>('cart-loading', () => false)
  const editsPaused = useState<boolean>('cart-edits-paused', () => false)
  const isCartOpen = useState<boolean>('cart-open', () => false)
  // Set by the checkout while it places an order. The cart can't change then,
  // from any control on the page, so the order is the cart the customer sent.
  const cartLocked = useState<boolean>('cart-locked', () => false)
  // Lines can't be edited while an order is placed or the whole cart changes.
  const linesLocked = computed(() => cartLocked.value || editsPaused.value)
  const toast = useToast()

  // ---- Whose cart is shown (called by plugins/account.client.ts)

  const showGuestCart = () => {
    if (!account) cartItems.value = readGuestCart<CartProduct>()
  }

  /**
   * Shows the signed-in account's cart, or the saved guest cart. Call it each
   * time the account changes. Resolves like syncCart.
   */
  const openCart = async (signedIn: boolean): Promise<boolean> => {
    // Never show the last account's lines to the next one. After signing in,
    // the guest's lines stay until the account's cart, which gets them, loads.
    if (account) cartItems.value = []
    account?.close()
    account = null
    isLoading.value = false
    editsPaused.value = false
    if (!signedIn) {
      showGuestCart()
      return true
    }

    account = createAccountCart<CartLine>({
      lines: cartItems,
      isBusy: isLoading,
      editsPaused,
      readLines: async () => {
        const { items } = await $fetch('/api/cart', { timeout: CART_REQUEST_TIMEOUT_MS })
        return items.map(({ id, productId, quantity, product }) => ({
          id,
          productId,
          quantity,
          product
        }))
      },
      saveQuantity: async (lineId, quantity, { keepalive }): Promise<void> => {
        await $fetch(`/api/cart/${lineId}`, {
          method: 'PATCH',
          body: { quantity },
          keepalive,
          timeout: CART_REQUEST_TIMEOUT_MS
        })
      },
      saveRemoval: async (lineId): Promise<void> => {
        await $fetch(`/api/cart/${lineId}`, {
          method: 'DELETE',
          timeout: CART_REQUEST_TIMEOUT_MS
        })
      },
      onEditFailed: (edit, e) => {
        console.error(`Failed to save a cart edit (${edit})`, e)
        toast.add(
          edit === 'quantity'
            ? {
                title: 'Nu s-a putut actualiza cantitatea',
                description: fetchFailure(e).message,
                color: 'error'
              }
            : { title: 'Nu s-a putut sterge produsul', color: 'error' }
        )
      },
      quantityDelayMs: QUANTITY_SEND_DELAY_MS
    })
    return syncCart()
  }

  /**
   * Loads the account's cart if that failed so far. Doesn't send a guest cart
   * again: if only the answer was lost, its products would count twice. The
   * next page load or the checkout does that.
   */
  const retryCart = async () => {
    const waiting = account && !account.isLoaded() && !isLoading.value
    if (waiting && readGuestCart().length === 0) await syncCart()
  }

  // ---- The whole cart

  /**
   * Adds the saved guest cart to the signed-in account's cart, then shows the
   * account's cart. Resolves to false if the guest cart couldn't be added: it
   * stays saved for the next try, and the screen stays as it is. Does nothing
   * for a guest.
   */
  const syncCart = async (): Promise<boolean> => {
    try {
      await account?.load(moveGuestCart)
      return true
    } catch (e) {
      console.error('Sync failed', e)
      toast.add({
        title: 'Produsele nu au putut fi adaugate in contul tau',
        description: 'Au ramas salvate in acest browser si vom incerca din nou.',
        color: 'error'
      })
      return false
    }
  }

  const moveGuestCart = async () => {
    const sent = readGuestCart<CartProduct>()
    if (sent.length === 0) return
    await $fetch('/api/cart/sync', {
      method: 'POST',
      body: { items: sent.map(({ productId, quantity }) => ({ productId, quantity })) },
      timeout: CART_REQUEST_TIMEOUT_MS
    })
    saveGuestCart(withoutSentLines(readGuestCart(), sent))
    // Signed out while it was being sent: the guest cart is on screen again.
    showGuestCart()
  }

  /**
   * Runs a request that changes the signed-in account's whole cart, then shows
   * the cart the server holds. These run one at a time, after the edits made
   * before them, and lines can't be edited meanwhile. Throws what the request
   * throws. Gives undefined, without sending it, if the account changed first.
   */
  const changeCart = async <T>(request: () => Promise<T>): Promise<T | undefined> =>
    account?.change(request)

  const addToCart = async (product: CartProduct, quantity = 1): Promise<void> => {
    if (cartLocked.value) return
    const signedIn = account !== null
    // Reports its own result, so a failure shows before the cart is read again.
    const add = async () => {
      try {
        if (signedIn) {
          await $fetch('/api/cart', {
            method: 'POST',
            body: { productId: product.id, quantity },
            timeout: CART_REQUEST_TIMEOUT_MS
          })
        } else {
          changeGuestCart((lines) => addGuestProduct(lines, product, quantity))
        }
        toast.add({ title: 'Produs adaugat in cos', color: 'success' })
      } catch (e) {
        console.error('Failed to add to cart', e)
        const failure = fetchFailure(e)
        toast.add({
          title: 'Eroare la adaugarea in cos',
          // No answer at all (the timeout, a dropped connection): the add may
          // still have been saved.
          description:
            signedIn && !failure.answered
              ? 'Serverul nu a raspuns. Verifica cosul inainte sa adaugi din nou.'
              : failure.message,
          color: 'error'
        })
      }
    }
    // The wait runs alongside the add, so it doesn't delay it.
    await Promise.all([
      signedIn ? changeCart(add) : add(),
      new Promise((resolve) => setTimeout(resolve, ADD_MIN_BUSY_MS))
    ])
  }

  // ---- One line

  const changeGuestCart = (change: (lines: CartLine[]) => CartLine[]) => {
    saveGuestCart(change(readGuestCart<CartProduct>()))
    showGuestCart()
  }

  const removeFromCart = async (itemId: number) => {
    if (linesLocked.value) return
    if (account) await account.remove(itemId)
    else changeGuestCart((lines) => lines.filter(({ id }) => id !== itemId))
  }

  const updateQuantity = async (itemId: number, value: number) => {
    const item = cartItems.value.find(({ id }) => id === itemId)
    if (!item || linesLocked.value) return

    // Nothing for an emptied field or an unchanged quantity (shared/utils/cart.ts).
    const quantity = nextCartQuantity(value, item.quantity)
    if (quantity === null) return
    if (quantity === 0) {
      await removeFromCart(itemId)
    } else if (account) {
      account.setQuantity(itemId, quantity)
    } else {
      changeGuestCart((lines) =>
        lines.map((line) => (line.id === itemId ? { ...line, quantity } : line))
      )
    }
  }

  // Added up in whole bani like the order's subtotal on the server, so checkout
  // shows the same free-shipping decision the order is charged with.
  const total = computed(() =>
    fromBani(
      sumLines(
        cartItems.value.map((item) => ({
          price: item.product?.price || 0,
          quantity: item.quantity
        }))
      )
    )
  )

  return {
    cartItems,
    isLoading,
    isCartOpen,
    cartLocked,
    linesLocked,
    total,
    addToCart,
    removeFromCart,
    updateQuantity,
    changeCart,
    syncCart,
    // For plugins/account.client.ts only.
    openCart,
    retryCart,
    showGuestCart
  }
}
