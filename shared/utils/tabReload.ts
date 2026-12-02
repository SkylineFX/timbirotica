/**
 * Loads a tab's page again once another tab has shown another account, and
 * the customer comes back to it: the server then decides whose page it is,
 * and the route middleware runs again. The tab doesn't ask the server first.
 *
 * Call `reloadIfNeeded` whenever the customer comes back to the tab, clicks
 * into its window or clicks in it. A hidden tab waits: each page load sends
 * several requests, so many at once would reach Cloudflare's limit (50 in 10 s
 * for each IP address).
 */
/**
 * How long a reload has before the next click or return starts it again. One
 * click into a window sends focus when the button is pressed and click when
 * it is released, and someone waiting for a slow page may click again: each
 * would cancel the reload and start it over.
 */
export const RELOAD_RESTART_AFTER_MS = 5_000

interface TabReloadOptions {
  /** The id of the account this tab shows, or null for a guest. */
  shownId: () => number | null
  isHidden: () => boolean
  /**
   * Whether an order is placed or the cart changes. A reload then would lose
   * the answer, and a guest cart sent again would be added twice.
   */
  isBusy: () => boolean
  /** Stops cart changes and orders until the page is gone. */
  lock: () => void
  reload: () => void
  /** The time in milliseconds, replaced by tests. */
  now?: () => number
}

export function createTabReload({
  shownId,
  isHidden,
  isBusy,
  lock,
  reload,
  now = Date.now
}: TabReloadOptions) {
  let outdated = false
  // When the last reload started, if one did.
  let reloadedAt: number | null = null

  return {
    /**
     * Another tab shows this account (null: a guest). This tab stays marked
     * until it reloads, whatever comes next: the tab that sent this may be
     * wrong, and only the server can tell.
     */
    hear(id: number | null): void {
      if (id !== shownId()) outdated = true
    },

    reloadIfNeeded(): void {
      if (isHidden()) return
      if (reloadedAt !== null) {
        // Started, but the page is still here: the customer stopped it (Esc,
        // the stop button), or it is still loading. Start it again, unless it
        // only just started. Its own lock doesn't count as busy.
        if (now() - reloadedAt < RELOAD_RESTART_AFTER_MS) return
        reloadedAt = now()
        return reload()
      }
      if (!outdated || isBusy()) return
      reloadedAt = now()
      lock()
      reload()
    }
  }
}
