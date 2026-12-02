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
}

export function createTabReload({ shownId, isHidden, isBusy, lock, reload }: TabReloadOptions) {
  let outdated = false
  let reloading = false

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
      // Started, but the page is still here: the customer stopped it (Esc,
      // the stop button). Start it again. Its own lock doesn't count as busy.
      if (reloading) return reload()
      if (!outdated || isBusy()) return
      reloading = true
      lock()
      reload()
    }
  }
}
