/**
 * The favorites of one signed-in account, as one tab shows and changes them. A
 * new one is made each time the account changes, and the old one is closed, so
 * one account's favorites never reach the next one's list or screen.
 *
 * The screen always shows two things together: the saved favorites, as far as
 * the server has confirmed them, and the customer's newest choice for each
 * product that isn't settled yet. Choices show at once. Those for one product
 * are saved in order. When the last one is answered, it is dropped, so the
 * screen then shows what is saved. A failure never has to be undone on screen.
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
  // The favorites the server has confirmed, in its order.
  let saved: Favorite[] = []
  // By product, oldest first: the customer's newest choice, until it is
  // settled. The favorite they added, or null if they removed it.
  const choices = new Map<number, Favorite | null>()
  // The last change to each product: resolves once it is saved or has failed.
  const lastChanges = new Map<number, Promise<void>>()

  const notifyIfOpen = (event: FavoritesEvent) => {
    if (!closed) notify(event)
  }

  const show = () => {
    if (closed) return
    const added = [...choices.values()].filter((choice) => choice !== null).reverse()
    favorites.value = [...added, ...saved.filter(({ productId }) => !choices.has(productId))]
  }

  /**
   * Shows a choice at once, and saves it after the ones before it for the same
   * product. Resolves or fails with `save`, which updates `saved`.
   */
  const choose = async (
    productId: number,
    choice: Favorite | null,
    save: () => Promise<void>
  ): Promise<void> => {
    choices.delete(productId) // so the new one goes last
    choices.set(productId, choice)
    show()
    const change = (lastChanges.get(productId) ?? Promise.resolve()).then(async () => {
      // Sent after closing, it would change the next account's favorites.
      if (!closed) await save()
    })
    const settled = change.catch(() => {})
    lastChanges.set(productId, settled)
    try {
      await change
    } finally {
      if (lastChanges.get(productId) === settled) choices.delete(productId)
      show()
    }
  }

  const readList = async () => {
    try {
      const latest = await readFavorites()
      saved = latest
      show()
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
      const { productId } = favorite
      if (favorites.value.some((f) => f.productId === productId)) {
        notify('alreadyAdded')
        return
      }
      try {
        await choose(productId, favorite, async () => {
          const id = await saveFavorite(productId)
          // Still saved if removing it failed: it keeps its place and date, as
          // on the server.
          const isSaved = saved.some((f) => f.productId === productId)
          saved = isSaved
            ? saved.map((f) => (f.productId === productId ? { ...f, id } : f))
            : [{ ...favorite, id }, ...saved]
        })
        notifyIfOpen('added')
      } catch {
        notifyIfOpen('addFailed')
      }
    },

    async remove(id) {
      const productId = favorites.value.find((f) => f.id === id)?.productId
      if (productId === undefined || closed) return
      try {
        await choose(productId, null, async () => {
          const favorite = saved.find((f) => f.productId === productId)
          if (!favorite) return // adding it failed, so there is nothing to delete
          await deleteFavorite(favorite.id)
          saved = saved.filter((f) => f !== favorite)
        })
        notifyIfOpen('removed')
      } catch {
        notifyIfOpen('removeFailed')
      }
    },

    close() {
      closed = true
    }
  }
}
