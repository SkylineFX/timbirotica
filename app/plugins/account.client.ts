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
  const { user } = useUserSession()
  const { cartLocked, isLoading, openCart, retryCart, showGuestCart } = useCart()
  const { openFavorites, retryFavorites } = useFavorites()
  const userId = computed(() => user.value?.id ?? null)

  const start = () => {
    // Tabs tell each other whose account they show. When another tab shows
    // another one, this tab loads its page again once the customer comes
    // back to it, and the server decides whose page it is. The page then has
    // no data of the last account, and its route middleware runs again.
    // Hidden tabs wait: each page load sends several requests, so many at once
    // would reach Cloudflare's limit (50 in 10 s for each IP address).
    const otherTabs = new BroadcastChannel('account')
    let outdated = false
    const reloadIfOutdated = () => {
      if (!outdated || document.visibilityState === 'hidden') return
      // Not while an order is placed or the cart changes: the reload would
      // lose the answer, and a guest cart sent again would be added twice.
      // The next time the customer comes back, it tries again.
      if (cartLocked.value || isLoading.value) return
      // From here, nothing can order or change the cart until the page is gone.
      cartLocked.value = true
      window.location.reload()
    }
    otherTabs.onmessage = ({ data }) => {
      // Marked until the reload, whatever comes next: the tab that sent this
      // may be wrong, and only the server can tell.
      if (data !== userId.value) outdated = true
    }
    document.addEventListener('visibilitychange', reloadIfOutdated)
    // Also a click into a window next to another one, which stays visible.
    window.addEventListener('focus', reloadIfOutdated)

    watch(
      userId,
      (id) => {
        void openFavorites(id !== null)
        // Tell the other tabs only once the guest cart is in the account's
        // cart: they share the saved guest cart, and would add it as well.
        void openCart(id !== null, () => otherTabs.postMessage(id))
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

    // If the cart or favorites couldn't be read, try again on the next page.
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
