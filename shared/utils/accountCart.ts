import { CartChangeNotSentError } from '~~/shared/utils/cart'
import { createLatestWinsSender } from '~~/shared/utils/latestWins'

/**
 * The cart of one signed-in account, as one tab shows and changes it. A new one
 * is made each time the account changes, and the old one is closed, so nothing
 * that belongs to one account can reach the next one's cart or screen.
 *
 * There are two kinds of changes:
 * - Edits change one line: its quantity, or removing it. A quantity shows at
 *   once and is saved in the background; a removed line leaves the screen once
 *   the server has removed it. Edits of different lines don't wait for each
 *   other.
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
  /**
   * Removes the line on the server, then from the screen, not before `shownUntil`
   * resolves. If that fails, the line stays. Ignored while lines can't be edited.
   */
  remove(lineId: number, shownUntil?: Promise<unknown>): Promise<void>
  /**
   * Saves the edits still waiting and resolves when every edit has its answer:
   * false if a quantity change or a removal failed. `keepalive` lets the
   * quantity changes finish after the page closes.
   */
  saveEdits(options?: { keepalive?: boolean }): Promise<boolean>
  /**
   * Runs whole-cart work and gives back what it gives, or throws what it
   * throws. The server's cart is read after that and shown, also when the work
   * failed: it may have been saved without an answer. Throws a
   * CartChangeNotSentError, without running the work, if the cart was closed
   * first.
   */
  change<T>(work: () => Promise<T>): Promise<T>
  /**
   * Runs `before`, calls `onReady`, then shows the cart the server holds. If
   * `before` fails, the screen stays as it is.
   */
  load(before: () => Promise<void>): Promise<void>
  /** Resolves once all whole-cart work asked for so far is done, its reads included. */
  whenIdle(): Promise<void>
  /** Whether the last read of the server's cart failed, or there was none yet. */
  needsRead(): boolean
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
  /** Called each time the `before` of a `load` worked, unless the cart was closed by then. */
  onReady: () => void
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
  onReady,
  onEditFailed,
  quantityDelayMs
}: AccountCartOptions<Line>): AccountCart {
  let closed = false
  // Whether the server's cart has been shown, so its lines can be edited.
  let loaded = false
  let needsRead = true
  // Whole-cart work waiting or running, and when the last of it is done.
  let workCount = 0
  let lastWork: Promise<unknown> = Promise.resolve()
  // Removals on their way, each resolving to false if it failed.
  const removals = new Set<Promise<boolean>>()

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
    const [quantitiesSaved, ...removed] = await Promise.all([
      quantities.flush(options),
      ...removals
    ])
    return quantitiesSaved && removed.every(Boolean)
  }

  const showServerCart = async () => {
    if (closed) return
    try {
      const latest = await readLines()
      if (closed) return
      lines.value = latest
      loaded = true
      needsRead = false
    } catch (error) {
      console.error('Failed to fetch cart', error)
      // The screen stays as it is.
      needsRead = true
    }
  }

  const runInTurn = <T>(work: () => Promise<T>): Promise<T> => {
    workCount++
    showStatus()
    const result = lastWork.then(async () => {
      try {
        await saveEdits()
        return await work()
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

    async remove(lineId, shownUntil) {
      const line = lines.value.find(({ id }) => id === lineId)
      if (!line || closed || editsPaused.value) return

      const removal = (async () => {
        try {
          // A quantity change still on its way would reach a deleted line.
          await quantities.cancel(lineId)
          if (!closed) await saveRemoval(lineId)
          await shownUntil
          if (!closed) lines.value = lines.value.filter(({ id }) => id !== lineId)
          return true
        } catch (error) {
          if (closed) return true
          onEditFailed('removal', error)
          // The line may be gone (removed on another device), or hold another
          // quantity than the one shown.
          void runInTurn(showServerCart)
          return false
        }
      })()
      removals.add(removal)
      await removal
      removals.delete(removal)
    },

    saveEdits,

    change(work) {
      const result = runInTurn(() => {
        if (closed) throw new CartChangeNotSentError('The account changed')
        return work()
      })
      // Asked for now, so nothing runs between the work and its read, but the
      // result doesn't wait for the read.
      void runInTurn(showServerCart)
      return result
    },

    load: (before) =>
      runInTurn(async () => {
        if (closed) return
        await before()
        if (!closed) onReady()
        await showServerCart()
      }),

    whenIdle: async () => {
      await lastWork
    },

    needsRead: () => needsRead,

    close() {
      closed = true
    }
  }
}
