import { GUEST_CART_KEY } from '~~/shared/utils/guestCart'
import { requestLimit } from '~~/shared/utils/requestLimit'
import { withShownAccount } from '~~/shared/utils/shownAccount'
import { createTabReload } from '~~/shared/utils/tabReload'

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

  // Loads the page again once it shows an account that is no longer signed in
  // (shared/utils/tabReload.ts).
  const tabs = createTabReload({
    shownId: () => userId.value,
    isHidden: () => document.visibilityState === 'hidden',
    // cartLocked: an order is being placed.
    isBusy: () => cartLocked.value || isLoading.value,
    signedInId: async () => {
      const { user: signedIn } = await $fetch('/api/_auth/session', { signal: requestLimit() })
      return signedIn?.id ?? null
    },
    reload: () => window.location.reload()
  })

  // Every request to the shop's API names the account this page shows, so the
  // server refuses one for an account that is no longer signed in
  // (shared/utils/shownAccount.ts). Set before any request of this page.
  window.fetch = withShownAccount(window.fetch.bind(window), {
    page: window.location,
    shownId: () => userId.value,
    onRefused: tabs.refused
  })

  const start = () => {
    // Tabs tell each other whose account they show.
    const otherTabs = new BroadcastChannel('account')
    otherTabs.onmessage = ({ data }) => tabs.hear(data)
    const reloadIfNeeded = () => void tabs.reloadIfNeeded()
    document.addEventListener('visibilitychange', reloadIfNeeded)
    // Also a click into a window next to another one, which stays visible.
    window.addEventListener('focus', reloadIfNeeded)
    // And a click in the window.
    document.addEventListener('click', reloadIfNeeded, true)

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
