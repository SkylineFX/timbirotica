/**
 * The favorites of one signed-in account, as one tab shows and changes them. A
 * new one is made each time the account changes, and the old one is closed, so
 * one account's favorites never reach the next one's list or screen.
 *
 * A change shows at once. Until it is saved, other changes to that product are
 * ignored, everywhere in the tab, like a second click on "Adauga in cos". So
 * only one change to a product is ever on its way, and a failure only has to
 * undo that one. Other products can change meanwhile.
 */
export interface AccountFavorites<Favorite> {
  /**
   * Loads the list once, even if it is empty. After a failure, the next call
   * tries again. Resolves to whether this account's list is on screen.
   */
  load(): Promise<boolean>
  /**
   * Adds a favorite under a temporary id, replaced by the saved one's. Waits
   * for the list, which would replace it. Ignored while the product changes.
   */
  add(favorite: Favorite): Promise<void>
  /** Ignored while the product changes. */
  remove(id: number): Promise<void>
  /** The account changed: drops the changes still waiting, and shows nothing more. */
  close(): void
}

/** What happened, for the message to the customer. */
export type FavoritesEvent =
  'loadFailed' | 'alreadyAdded' | 'added' | 'addFailed' | 'removed' | 'removeFailed'

interface AccountFavoritesOptions<Favorite> {
  /** The favorites on screen. */
  favorites: { value: Favorite[] }
  readFavorites: () => Promise<Favorite[]>
  /** Saves a favorite and gives its id. */
  saveFavorite: (productId: number) => Promise<number>
  deleteFavorite: (id: number) => Promise<void>
  notify: (event: FavoritesEvent) => void
}

export function createAccountFavorites<Favorite extends { id: number; productId: number }>({
  favorites,
  readFavorites,
  saveFavorite,
  deleteFavorite,
  notify
}: AccountFavoritesOptions<Favorite>): AccountFavorites<Favorite> {
  let closed = false
  let loading: Promise<boolean> | null = null
  // The products whose change is being saved.
  const saving = new Set<number>()

  const notifyIfOpen = (event: FavoritesEvent) => {
    if (!closed) notify(event)
  }

  /** Runs `save`, ignoring other changes to the product until it is answered. */
  const saveAlone = async (productId: number, save: () => Promise<void>) => {
    saving.add(productId)
    try {
      await save()
    } finally {
      saving.delete(productId)
    }
  }

  const readList = async () => {
    try {
      const latest = await readFavorites()
      if (!closed) favorites.value = latest
      return !closed
    } catch (error) {
      console.error('Failed to fetch favorites', error)
      loading = null
      notifyIfOpen('loadFailed')
      return false
    }
  }

  const load = () => (loading ??= readList())

  return {
    load,

    async add(favorite) {
      const { id: temporaryId, productId } = favorite
      if (!(await load()) || closed || saving.has(productId)) return
      if (favorites.value.some((f) => f.productId === productId)) {
        notify('alreadyAdded')
        return
      }
      favorites.value = [favorite, ...favorites.value]
      const added = favorites.value[0]
      try {
        await saveAlone(productId, async () => {
          const id = await saveFavorite(productId)
          // Removing it later deletes the saved favorite.
          if (added) added.id = id
        })
        notifyIfOpen('added')
      } catch {
        if (closed) return
        favorites.value = favorites.value.filter((f) => f.id !== temporaryId)
        notify('addFailed')
      }
    },

    async remove(id) {
      const index = favorites.value.findIndex((f) => f.id === id)
      const removed = favorites.value[index]
      if (!removed || closed || saving.has(removed.productId)) return
      favorites.value = favorites.value.filter((f) => f.id !== id)
      try {
        await saveAlone(removed.productId, () => deleteFavorite(removed.id))
        notifyIfOpen('removed')
      } catch {
        if (closed) return
        // Put it back in its place. Other favorites may have changed meanwhile.
        favorites.value = [
          ...favorites.value.slice(0, index),
          removed,
          ...favorites.value.slice(index)
        ]
        notify('removeFailed')
      }
    },

    close() {
      closed = true
    }
  }
}
