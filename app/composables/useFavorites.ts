import {
  createAccountFavorites,
  type AccountFavorites,
  type FavoritesEvent
} from '~~/shared/utils/accountFavorites'
import { requestLimit } from '~~/shared/utils/requestLimit'
import type { InternalApi } from 'nitropack/types'

/** A favorite, as GET /api/favorites sends it. */
export type Favorite = InternalApi['/api/favorites']['get'][number]

/**
 * A product as the favorites list holds it. Product listings and the product
 * page send these fields and more, so their products can be added as they are.
 */
export type FavoriteProduct = Favorite['product']

// The favorites of the signed-in account (shared/utils/accountFavorites.ts),
// or null for a guest. plugins/account.client.ts sets it through
// openFavorites, so it stays null on the server. Shared by every
// useFavorites() caller in this browser.
let account: AccountFavorites<Favorite> | null = null

const TOASTS = {
  loadFailed: { title: 'Eroare la incarcarea favoritelor', color: 'error' },
  alreadyAdded: { title: 'Produsul este deja la favorite', color: 'info' },
  added: { title: 'Produs adaugat la favorite', color: 'success' },
  addFailed: { title: 'Eroare la adaugare', color: 'error' },
  removed: { title: 'Sters de la favorite', color: 'success' },
  removeFailed: { title: 'Eroare la stergere', color: 'error' }
} as const satisfies Record<FavoritesEvent, object>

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
    account?.close()
    account = null
    favorites.value = []
    if (!signedIn) return

    account = createAccountFavorites<Favorite>({
      favorites,
      readFavorites: () => $fetch('/api/favorites', { signal: requestLimit() }),
      saveFavorite: async (productId) => {
        const { id } = await $fetch('/api/favorites', {
          method: 'POST',
          body: { productId },
          signal: requestLimit()
        })
        return id
      },
      deleteFavorite: async (id): Promise<void> => {
        await $fetch(`/api/favorites/${id}`, { method: 'DELETE', signal: requestLimit() })
      },
      notify: (event) => toast.add(TOASTS[event])
    })
    await account.load()
  }

  /** Loads the account's favorites if that failed so far. */
  const retryFavorites = async () => {
    await account?.load()
  }

  const addToFavorites = async (product: FavoriteProduct) => {
    const userId = user.value?.id
    if (userId === undefined) {
      toast.add({ title: 'Trebuie sa fii autentificat', color: 'warning' })
      // Return to this page after signing in.
      return navigateTo({ path: '/user/login', query: { redirect: route.fullPath } })
    }
    await account?.add({
      id: Date.now(), // until it is saved
      userId,
      productId: product.id,
      createdAt: new Date().toISOString(),
      product
    })
  }

  const removeFromFavorites = async (favoriteId: number) => {
    await account?.remove(favoriteId)
  }

  return {
    favorites,
    isFavoritesOpen,
    addToFavorites,
    removeFromFavorites,
    // For plugins/account.client.ts only.
    openFavorites,
    retryFavorites
  }
}
