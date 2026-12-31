import { createAccountCart, type AccountCart } from '~~/shared/utils/accountCart'
import { CartChangeNotSentError, cartAddFailureText, nextCartQuantity } from '~~/shared/utils/cart'
import { fetchFailure } from '~~/shared/utils/fetchFailure'
import {
  addGuestProduct,
  moveGuestCart,
  readGuestCart,
  saveGuestCart,
  type GuestCartLine
} from '~~/shared/utils/guestCart'
import { fromBani, sumLines } from '~~/shared/utils/money'
import { requestLimit } from '~~/shared/utils/requestLimit'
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

// The shortest time removeFromCart takes. A cart line's trash button spins
// until its line leaves the screen, and ignores clicks. The next line's button
// moves up under the mouse once the line is gone, so a double click's second
// click must still find the spinning button.
const REMOVE_MIN_BUSY_MS = 400

// How long the "Produs adaugat in cos" toast stays: twice the shop's 2.5 s
// (app.vue), because it has a "Vezi cosul" button to press.
const ADDED_TOAST_MS = 5000

/**
 * Saves the cart edits still waiting, and resolves when the server has
 * answered: false if a quantity change failed (the line is back at the quantity
 * the server holds, and a toast says so) or a removal failed (the line stays,
 * and a toast says so). Call it before ending the session: an edit sent after
 * logout is refused and lost.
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
  // The favorites panel's state (useFavorites): "Vezi cosul" closes it, since a
  // product can be added from it.
  const isFavoritesOpen = useState<boolean>('favorites-open', () => false)
  const toast = useToast()

  // ---- Whose cart is shown (called by plugins/account.client.ts)

  const showGuestCart = () => {
    if (!account) cartItems.value = readGuestCart<CartProduct>()
  }

  /**
   * Shows the signed-in account's cart, or the saved guest cart. Call it each
   * time the account changes. `onReady` runs once no saved guest cart waits to
   * be added to the account's cart: at once for a guest, and after each
   * syncCart that worked.
   */
  const openCart = async (signedIn: boolean, onReady: () => void): Promise<void> => {
    // Never show the last account's lines to the next one. After signing in,
    // the guest's lines stay until the account's cart, which gets them, loads.
    if (account) cartItems.value = []
    account?.close()
    account = null
    isLoading.value = false
    editsPaused.value = false
    if (!signedIn) {
      showGuestCart()
      onReady()
      return
    }

    account = createAccountCart<CartLine>({
      lines: cartItems,
      isBusy: isLoading,
      editsPaused,
      readLines: async () => {
        const { items } = await $fetch('/api/cart', { signal: requestLimit() })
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
          signal: requestLimit()
        })
      },
      saveRemoval: async (lineId): Promise<void> => {
        await $fetch(`/api/cart/${lineId}`, { method: 'DELETE', signal: requestLimit() })
      },
      onReady,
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
    await syncCart()
  }

  /**
   * Reads the account's cart again if the last read failed, after sending a
   * guest cart still saved. A guest cart whose answer was lost is sent with
   * the same id, so the shop doesn't add it twice.
   */
  const retryCart = async () => {
    if (account?.needsRead() && !isLoading.value) await syncCart()
  }

  // ---- The whole cart

  /**
   * Adds the saved guest cart to the signed-in account's cart, then shows the
   * account's cart. If the guest cart can't be added, it stays saved for the
   * next try, and the screen stays as it is. Does nothing for a guest.
   */
  const syncCart = async (): Promise<void> => {
    try {
      await account?.load(async () => {
        await moveGuestCart(async (items, token): Promise<void> => {
          await $fetch('/api/cart/sync', {
            method: 'POST',
            body: { items, token },
            signal: requestLimit()
          })
        })
        // Signed out while it was being sent: the guest cart is on screen.
        showGuestCart()
      })
    } catch (e) {
      console.error('Sync failed', e)
      toast.add({
        title: 'Produsele nu au putut fi adaugate in contul tau',
        description: 'Au ramas salvate in acest browser si vom incerca din nou.',
        color: 'error'
      })
    }
  }

  /**
   * Runs a request that changes the signed-in account's whole cart. These run
   * one at a time, after the edits made before them, and lines can't be edited
   * until the cart has been read again. Gives what the request gives as soon
   * as it is answered; whenCartIsIdle waits for the read. Throws what the
   * request throws, or a CartChangeNotSentError, without sending it, if the
   * account changed first.
   *
   * Give each request `signal: requestLimit()`: the ones after it wait for it.
   * Only placing an order has no limit, because giving up on one that was
   * saved would invite a second order.
   */
  const changeCart = async <T>(request: () => Promise<T>): Promise<T> => {
    if (!account) throw new CartChangeNotSentError('Nobody is signed in')
    return account.change(request)
  }

  /** Resolves once every change so far is done and the cart on screen is the server's. */
  const whenCartIsIdle = async () => account?.whenIdle()

  /** Adds the product; true once it is in the cart, false when the add failed or was refused. */
  const addToCart = async (product: CartProduct, quantity = 1): Promise<boolean> => {
    if (cartLocked.value) return false
    const add = async () => {
      const signedIn = account !== null
      try {
        if (signedIn) {
          await changeCart(() =>
            $fetch('/api/cart', {
              method: 'POST',
              body: { productId: product.id, quantity },
              signal: requestLimit()
            })
          )
        } else {
          changeGuestCart((lines) => addGuestProduct(lines, product, quantity))
        }
        // Longer than the usual 2.5 s, so there is time to press "Vezi cosul".
        toast.add({
          title: 'Produs adaugat in cos',
          color: 'neutral',
          orientation: 'horizontal',
          duration: ADDED_TOAST_MS,
          ui: {
            actions: 'gap-3',
            close:
              'relative p-1 text-muted hover:text-highlighted before:pointer-events-none before:absolute before:top-1/2 before:-left-0.5 before:h-4 before:w-px before:-translate-y-1/2 before:bg-(--ui-border)'
          },
          actions: [
            {
              label: 'Vezi cosul',
              color: 'primary',
              variant: 'link',
              size: 'sm',
              class: 'px-0 font-semibold hover:underline',
              onClick: () => {
                isFavoritesOpen.value = false
                isCartOpen.value = true
              }
            }
          ]
        })
        return true
      } catch (e) {
        console.error('Failed to add to cart', e)
        toast.add({
          title: 'Eroare la adaugarea in cos',
          description: signedIn ? cartAddFailureText(e) : undefined,
          color: 'error'
        })
        return false
      }
    }
    // The wait runs alongside the add, so it doesn't delay it.
    const [added] = await Promise.all([
      add(),
      new Promise((resolve) => setTimeout(resolve, ADD_MIN_BUSY_MS))
    ])
    return added
  }

  // ---- One line

  const changeGuestCart = (change: (lines: CartLine[]) => CartLine[]) => {
    saveGuestCart(change(readGuestCart<CartProduct>()))
    showGuestCart()
  }

  // The request is sent at once, and the line leaves the screen once it is
  // removed, no sooner than REMOVE_MIN_BUSY_MS.
  const removeFromCart = async (itemId: number) => {
    if (linesLocked.value) return
    const shortest = new Promise((resolve) => setTimeout(resolve, REMOVE_MIN_BUSY_MS))
    if (account) {
      await account.remove(itemId, shortest)
    } else {
      await shortest
      changeGuestCart((lines) => lines.filter(({ id }) => id !== itemId))
    }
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
    whenCartIsIdle,
    syncCart,
    // For plugins/account.client.ts only.
    openCart,
    retryCart,
    showGuestCart
  }
}
