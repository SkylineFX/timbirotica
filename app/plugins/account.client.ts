import { isNavigationFailure, NavigationFailureType } from 'vue-router'
import type { UserSession } from '#auth-utils'
import { createAccountTabs } from '~~/shared/utils/accountTabs'
import { GUEST_CART_KEY } from '~~/shared/utils/guestCart'
import { requestLimit } from '~~/shared/utils/requestLimit'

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
  const { user, session } = useUserSession()
  const { cartLocked, openCart, retryCart, showGuestCart } = useCart()
  const { openFavorites, retryFavorites } = useFavorites()
  const userId = computed(() => user.value?.id ?? null)

  const start = () => {
    let isOpeningPage = false
    const otherTabs = new BroadcastChannel('account')
    const tabs = createAccountTabs<UserSession>({
      shownId: () => userId.value,
      // cartLocked: an order is being placed.
      canChange: () => document.visibilityState !== 'hidden' && !cartLocked.value && !isOpeningPage,
      // Not useUserSession().fetch(), which takes a failed request for a
      // sign-out.
      readSession: () => $fetch('/api/_auth/session', { signal: requestLimit() }),
      idOf: (latest) => latest.user?.id ?? null,
      // Every page whose middleware checks the account: the account pages, the
      // checkout, the admin pages, and the login and registration pages.
      pageNeedsAccount: () => Boolean(router.currentRoute.value.meta.middleware),
      show: (latest) => {
        session.value = latest
      },
      reload: () => window.location.reload()
    })
    otherTabs.onmessage = ({ data }) => void tabs.hear(data)
    document.addEventListener('visibilitychange', () => void tabs.catchUp())
    watch(cartLocked, () => void tabs.catchUp())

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

    // Not router.beforeEach: that would run after the next page's middleware,
    // which takes a request. Not page:loading:end either: it also comes when a
    // newer click cancels a page change, and Nuxt can leave it out.
    nuxtApp.hook('page:loading:start', () => {
      isOpeningPage = true
    })
    router.onError(() => {
      isOpeningPage = false
      void tabs.catchUp()
    })
    // What couldn't be read or checked is tried again on the next page.
    router.afterEach((_to, _from, failure) => {
      // Cancelled by a newer one, which is still opening its page.
      if (isNavigationFailure(failure, NavigationFailureType.cancelled)) return
      isOpeningPage = false
      void tabs.catchUp()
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
