import type { InternalApi } from 'nitropack/types'

/** A favorite, as GET /api/favorites sends it. */
export type Favorite = InternalApi['/api/favorites']['get'][number]

/**
 * A product as the favorites list holds it. Product listings and the product
 * page send these fields and more, so their products can be added as they are.
 */
export type FavoriteProduct = Favorite['product']

// The signed-in account whose favorites are shown, or null for a guest: a new
// object each time the account changes, so an answer meant for the last
// account can tell. `load` is its list being loaded, or already loaded, and
// null before that and after a failure. plugins/account.client.ts sets it
// through openFavorites, so it stays null on the server. Shared by every
// useFavorites() caller in this browser.
let account: { load: Promise<boolean> | null } | null = null

// Changes wait for the list, so one that never answers must not hold them up.
const FAVORITES_LOAD_TIMEOUT_MS = 15_000

export const useFavorites = () => {
  const { user } = useUserSession()
  const route = useRoute()
  const favorites = useState<Favorite[]>('favorites', () => [])
  const isFavoritesOpen = useState<boolean>('favorites-open', () => false)
  const toast = useToast()

  /**
   * Shows the signed-in account's favorites, or none for a guest. Call it each
   * time the account changes (plugins/account.client.ts does).
   */
  const openFavorites = async (signedIn: boolean) => {
    favorites.value = []
    account = signedIn ? { load: null } : null
    await loadFavorites()
  }

  /**
   * Loads the account's list once, even if it is empty. After a failure, the
   * next call tries again. Resolves to whether this account's list is loaded.
   */
  const loadFavorites = (): Promise<boolean> => {
    const current = account
    if (!current) return Promise.resolve(false)
    current.load ??= (async () => {
      try {
        const data = await $fetch('/api/favorites', { timeout: FAVORITES_LOAD_TIMEOUT_MS })
        if (current === account) favorites.value = data
        return true
      } catch (e) {
        console.error('Failed to fetch favorites', e)
        current.load = null
        if (current === account) {
          toast.add({ title: 'Eroare la incarcarea favoritelor', color: 'error' })
        }
        return false
      }
    })()
    return current.load
  }

  const addToFavorites = async (product: FavoriteProduct) => {
    const userId = user.value?.id
    if (userId === undefined) {
      toast.add({ title: 'Trebuie sa fii autentificat', color: 'warning' })
      // Return to this page after signing in.
      return navigateTo({ path: '/user/login', query: { redirect: route.fullPath } })
    }

    // A list still loading would replace this change when it arrives.
    const current = account
    if (!(await loadFavorites()) || current !== account) return

    const exists = favorites.value.some((f) => f.productId === product.id)
    if (exists) {
      toast.add({ title: 'Produsul este deja la favorite', color: 'info' })
      return
    }

    // Add to local state immediately
    const tempId = Date.now() // placeholder ID
    favorites.value.unshift({
      id: tempId,
      userId,
      productId: product.id,
      createdAt: new Date().toISOString(),
      product: product
    })

    try {
      const res = await $fetch('/api/favorites', {
        method: 'POST',
        body: { productId: product.id }
      })
      if (current !== account) return
      toast.add({ title: 'Produs adaugat la favorite', color: 'success' })
      // Swap the temporary id for the saved row's id, so removing it later
      // deletes the right row.
      const item = favorites.value.find((f) => f.id === tempId)
      if (item) {
        item.id = res.id
      } else {
        // Removed again while it was being saved: delete the saved row too.
        await $fetch(`/api/favorites/${res.id}`, { method: 'DELETE' }).catch(() => {})
      }
    } catch {
      if (current !== account) return
      // Rollback
      favorites.value = favorites.value.filter((f) => f.id !== tempId)
      toast.add({ title: 'Eroare la adaugare', color: 'error' })
    }
  }

  const removeFromFavorites = async (favoriteId: number) => {
    const current = account
    const index = favorites.value.findIndex((f) => f.id === favoriteId)
    const removed = favorites.value[index]
    if (!removed) return
    // Optimistic
    favorites.value = favorites.value.filter((f) => f.id !== favoriteId)

    try {
      await $fetch(`/api/favorites/${favoriteId}`, {
        method: 'DELETE'
      })
      if (current !== account) return
      toast.add({ title: 'Sters de la favorite', color: 'success' })
    } catch {
      if (current !== account) return
      // Put back only this one: others may have changed meanwhile.
      favorites.value = [
        ...favorites.value.slice(0, index),
        removed,
        ...favorites.value.slice(index)
      ]
      toast.add({ title: 'Eroare la stergere', color: 'error' })
    }
  }

  return {
    favorites,
    isFavoritesOpen,
    addToFavorites,
    removeFromFavorites,
    // For plugins/account.client.ts only.
    openFavorites,
    loadFavorites
  }
}
