import { GUEST_CART_KEY } from '~~/shared/utils/guestCart'

/**
 * The one place that decides whose cart and favorites this tab shows. Nothing
 * else follows sign-ins and sign-outs: components only show and change what is
 * open here, and the checkout asks for a fresh cart.
 *
 * It follows the user's id, not only whether someone is signed in: another
 * account can sign in from another tab, and this tab then goes straight from
 * one account to the other.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  const { user, fetch: refreshSession } = useUserSession()
  const { openCart, retryCart, showGuestCart } = useCart()
  const { openFavorites, retryFavorites } = useFavorites()
  const userId = computed(() => user.value?.id ?? null)

  const start = () => {
    // Tabs tell each other who is signed in. One that shows someone else asks
    // the server, so open tabs follow a sign-in or sign-out. A hidden tab does
    // so once it is looked at: each one sends about three requests, so many
    // tabs at once would reach Cloudflare's limit (50 in 10 s for each IP
    // address) and block the customer.
    let outdated = false
    const catchUp = () => {
      if (!outdated || document.visibilityState === 'hidden') return
      outdated = false
      void refreshSession()
    }
    const otherTabs = new BroadcastChannel('account')
    otherTabs.onmessage = ({ data }) => {
      outdated = data !== userId.value
      catchUp()
    }
    document.addEventListener('visibilitychange', catchUp)

    watch(
      userId,
      async (id) => {
        void openFavorites(id !== null)
        // Tell the other tabs only once the guest cart is in the account's
        // cart: they share the saved guest cart, and would add it as well.
        const guestCartMoved = await openCart(id !== null)
        if (guestCartMoved && id === userId.value) otherTabs.postMessage(id)
      },
      // Sync: between the new session and this, a click must not act on the
      // last account's cart.
      { immediate: true, flush: 'sync' }
    )

    // Another tab changed the guest cart. A null key: it cleared the storage.
    window.addEventListener('storage', ({ key }) => {
      if (key === GUEST_CART_KEY || key === null) showGuestCart()
    })

    // Leaving the page within the wait before a quantity change is sent would
    // lose it. When the page is hidden (tab switched, app backgrounded) or
    // closed, send waiting changes at once, as keepalive requests that finish
    // after the page is gone. A change still queued behind a request in flight
    // can be lost if the page closes before that request answers (one round
    // trip).
    const saveBeforeLeaving = () => void saveCartEdits({ keepalive: true })
    window.addEventListener('pagehide', saveBeforeLeaving)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveBeforeLeaving()
    })

    // If the cart or favorites couldn't be loaded, try again on the next page.
    router.afterEach(() => {
      void retryCart()
      void retryFavorites()
    })
  }

  // On a page load, wait until hydration has finished: the server can't see
  // the saved guest cart and renders an empty one, so filling it earlier made
  // the header badge differ from the server HTML ("Hydration completed but
  // contains mismatches").
  if (nuxtApp.isHydrating) nuxtApp.hooks.hookOnce('app:suspense:resolve', start)
  else start()
})
