/**
 * The favorites of one signed-in account, as one tab shows and changes them. A
 * new one is made each time the account changes, and the old one is closed, so
 * one account's favorites never reach the next one's list or screen.
 *
 * Changes show at once. Those to one product are saved in order, so removing
 * it while it is still being added, or adding it again while it is being
 * removed, ends the way the customer left it.
 */
export interface AccountFavorites<Favorite> {
  /**
   * Loads the list once, even if it is empty. After a failure, the next call
   * tries again. Resolves to whether this account's list is on screen.
   */
  load(): Promise<boolean>
  /** Adds a favorite under a temporary id, replaced by the saved one's. Waits for the list, which would replace it. */
  add(favorite: Favorite): Promise<void>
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
  // The last change to each product: resolves once it is saved or has failed.
  const lastChanges = new Map<number, Promise<unknown>>()

  const isListed = (productId: number) => favorites.value.some((f) => f.productId === productId)

  const notifyIfOpen = (event: FavoritesEvent) => {
    if (!closed) notify(event)
  }

  /** Saves a change after the ones before it. `isLast` tells whether no newer change to the product came. */
  const saveInOrder = <T>(productId: number, save: () => Promise<T>) => {
    const result = (lastChanges.get(productId) ?? Promise.resolve()).then(() => {
      // Sent now, it would change the next account's favorites.
      if (closed) throw new Error('The account changed before this was saved')
      return save()
    })
    const settled = result.catch(() => {})
    lastChanges.set(productId, settled)
    return { result, isLast: () => lastChanges.get(productId) === settled }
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
      if (!(await load()) || closed) return
      const { id: temporaryId, productId } = favorite
      if (isListed(productId)) {
        notify('alreadyAdded')
        return
      }
      favorites.value = [favorite, ...favorites.value]
      const added = favorites.value[0]
      try {
        const id = await saveInOrder(productId, () => saveFavorite(productId)).result
        // A removal still waiting for this deletes the saved favorite.
        if (added) added.id = id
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
      if (!removed || closed) return
      favorites.value = favorites.value.filter((f) => f.id !== id)
      const removal = saveInOrder(removed.productId, () => deleteFavorite(removed.id))
      try {
        await removal.result
        notifyIfOpen('removed')
      } catch {
        if (closed) return
        // Put back only this one. A newer change to it, such as adding it
        // again, decides what the screen shows.
        if (removal.isLast()) {
          favorites.value = [
            ...favorites.value.slice(0, index),
            removed,
            ...favorites.value.slice(index)
          ]
        }
        notify('removeFailed')
      }
    },

    close() {
      closed = true
    }
  }
}
