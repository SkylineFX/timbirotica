/**
 * The one place that decides whose favorites this tab shows, so nothing else
 * loads or clears them when someone signs in or out.
 *
 * It follows the user's id, not only whether someone is signed in: another
 * account can sign in from another tab, and this tab then goes straight from
 * one account to the other.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  const { user } = useUserSession()
  const { openFavorites, loadFavorites } = useFavorites()
  const userId = computed(() => user.value?.id ?? null)

  const start = () => {
    watch(
      userId,
      (id) => {
        void openFavorites(id !== null)
      },
      // Sync: between the new session and this, a click must not act on the
      // last account's favorites.
      { immediate: true, flush: 'sync' }
    )

    // If the favorites couldn't be loaded, try again on the next page.
    router.afterEach(() => {
      void loadFavorites()
    })
  }

  // On a page load, wait until hydration has finished, so the page still
  // matches the server HTML, which has no favorites.
  if (nuxtApp.isHydrating) nuxtApp.hooks.hookOnce('app:suspense:resolve', start)
  else start()
})
