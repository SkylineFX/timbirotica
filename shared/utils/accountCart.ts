import { createLatestWinsSender } from '~~/shared/utils/latestWins'

/**
 * The cart of one signed-in account, as one tab shows and changes it. A new one
 * is made each time the account changes, and the old one is closed, so nothing
 * that belongs to one account can reach the next one's cart or screen.
 *
 * There are two kinds of changes:
 * - Edits change one line: its quantity, or removing it. They show at once and
 *   are saved in the background, and edits of different lines don't wait for
 *   each other.
 * - Whole-cart work (adding a product, "Comanda din nou", the guest cart after
 *   signing in, placing an order, reading the cart) runs one at a time. Each
 *   one first waits for the edits made before it. From the moment it is asked
 *   for until it is done, lines can't be edited.
 *
 * So an edit never overlaps whole-cart work. Without this, a quantity worked
 * out before an add could be saved after it and undo it, and a cart read before
 * a removal could bring the removed line back on screen.
 */
export interface AccountCart {
  /** Shows the quantity at once and saves it soon. Ignored while lines can't be edited. */
  setQuantity(lineId: number, quantity: number): void
  /** Removes the line from the screen at once, and puts it back if that fails. Ignored while lines can't be edited. */
  remove(lineId: number): Promise<void>
  /**
   * Saves the edits still waiting and resolves when every edit has its answer:
   * false if a quantity change failed. `keepalive` lets the quantity changes
   * finish after the page closes.
   */
  saveEdits(options?: { keepalive?: boolean }): Promise<boolean>
  /**
   * Runs whole-cart work, then shows the cart the server holds, also when the
   * work failed: it may have been saved without an answer. Gives back what the
   * work gives, or undefined, without running it, if the cart was closed first.
   */
  change<T>(work: () => Promise<T>): Promise<T | undefined>
  /** Runs `before`, then shows the cart the server holds. If `before` fails, the screen stays as it is. */
  load(before: () => Promise<void>): Promise<void>
  /** Whether the server's cart has been shown. */
  isLoaded(): boolean
  /** The account changed: drops the edits and work still waiting, and shows nothing more. */
  close(): void
}

interface AccountCartOptions<Line> {
  /** The lines on screen. */
  lines: { value: Line[] }
  /** Set to whether whole-cart work is waiting or running. */
  isBusy: { value: boolean }
  /** Set to whether lines can't be edited: during whole-cart work, and until the server's cart is shown. */
  editsPaused: { value: boolean }
  readLines: () => Promise<Line[]>
  saveQuantity: (lineId: number, quantity: number, options: { keepalive: boolean }) => Promise<void>
  saveRemoval: (lineId: number) => Promise<void>
  /** An edit failed, and the screen no longer shows it. */
  onEditFailed: (edit: 'quantity' | 'removal', error: unknown) => void
  /** How long a line's quantity must stay unchanged before it is saved. */
  quantityDelayMs: number
}

export function createAccountCart<Line extends { id: number; quantity: number }>({
  lines,
  isBusy,
  editsPaused,
  readLines,
  saveQuantity,
  saveRemoval,
  onEditFailed,
  quantityDelayMs
}: AccountCartOptions<Line>): AccountCart {
  let closed = false
  let loaded = false
  // Whole-cart work waiting or running, and when the last of it is done.
  let workCount = 0
  let lastWork: Promise<unknown> = Promise.resolve()
  const removals = new Set<Promise<void>>()

  const showStatus = () => {
    if (closed) return
    isBusy.value = workCount > 0
    editsPaused.value = workCount > 0 || !loaded
  }
  showStatus()

  const quantities = createLatestWinsSender<number>(
    async (lineId, quantity, options) => {
      if (!closed) await saveQuantity(lineId, quantity, options)
    },
    (lineId, confirmed, error) => {
      if (closed) return
      // A line removed meanwhile needs no correction or message.
      const line = lines.value.find(({ id }) => id === lineId)
      if (!line) return
      line.quantity = confirmed
      onEditFailed('quantity', error)
    },
    { delayMs: quantityDelayMs }
  )

  const saveEdits = async (options?: { keepalive?: boolean }) => {
    const [quantitiesSaved] = await Promise.all([quantities.flush(options), ...removals])
    return quantitiesSaved
  }

  const showServerCart = async () => {
    if (closed) return
    try {
      const latest = await readLines()
      if (closed) return
      lines.value = latest
      loaded = true
    } catch (error) {
      console.error('Failed to fetch cart', error)
      // The screen stays as it is.
    }
  }

  const runInTurn = <T>(work: () => Promise<T>): Promise<T | undefined> => {
    workCount++
    showStatus()
    const result = lastWork.then(async () => {
      try {
        await saveEdits()
        return closed ? undefined : await work()
      } finally {
        workCount--
        showStatus()
      }
    })
    lastWork = result.catch(() => {}) // failed work must not stop the work after it
    return result
  }

  return {
    setQuantity(lineId, quantity) {
      const line = lines.value.find(({ id }) => id === lineId)
      if (!line || closed || editsPaused.value) return
      const previous = line.quantity
      line.quantity = quantity
      quantities.set(lineId, quantity, previous)
    },

    async remove(lineId) {
      const index = lines.value.findIndex(({ id }) => id === lineId)
      const line = lines.value[index]
      if (!line || closed || editsPaused.value) return
      lines.value = lines.value.filter(({ id }) => id !== lineId)

      const removal = (async () => {
        try {
          // A quantity change still on its way would reach a deleted line.
          await quantities.cancel(lineId)
          if (!closed) await saveRemoval(lineId)
        } catch (error) {
          if (closed) return
          lines.value = [...lines.value.slice(0, index), line, ...lines.value.slice(index)]
          onEditFailed('removal', error)
          // The line may be gone (removed on another device), or hold another
          // quantity than the one just put back.
          void runInTurn(showServerCart)
        }
      })()
      removals.add(removal)
      await removal
      removals.delete(removal)
    },

    saveEdits,

    change: (work) =>
      runInTurn(async () => {
        try {
          return await work()
        } finally {
          await showServerCart()
        }
      }),

    load: (before) =>
      runInTurn(async () => {
        await before()
        await showServerCart()
      }),

    isLoaded: () => loaded,

    close() {
      closed = true
    }
  }
}
