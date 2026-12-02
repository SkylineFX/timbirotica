/**
 * Loads a tab's page again when another account was signed in, or the account
 * signed out, in another tab, once the customer comes back to it: the page
 * then shows the account signed in now. Other tabs say which account they
 * show, but they can be wrong (a page still loading, or one that signed out
 * and in again with the same account), so the tab first asks the server who
 * is signed in, and reloads only if that isn't the account it shows.
 *
 * Call `reloadIfNeeded` whenever the customer comes back to the tab, clicks
 * into its window or clicks in it. A hidden tab waits: each page load sends
 * several requests, so many at once would reach Cloudflare's limit (50 in 10 s
 * for each IP address).
 *
 * Until it reloads, the server refuses what the page asks for another account
 * (shared/utils/shownAccount.ts), and the page then reloads at once: call
 * `refused`. That also covers a reload the customer stopped (Esc, the stop
 * button).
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
  /** Asks the server who is signed in: the account's id, or null for nobody. */
  signedInId: () => Promise<number | null>
  reload: () => void
}

export function createTabReload({
  shownId,
  isHidden,
  isBusy,
  signedInId,
  reload
}: TabReloadOptions) {
  // Another tab showed another account, and the server hasn't confirmed this
  // tab's account since.
  let outdated = false
  // How many times another tab showed another account, so a check can tell
  // whether one did while it waited for the server.
  let marks = 0
  let checking = false
  let reloading = false

  const startReload = () => {
    reloading = true
    reload()
  }

  return {
    /** Another tab shows this account (null: a guest). */
    hear(id: number | null): void {
      if (id === shownId()) return
      outdated = true
      marks++
    },

    async reloadIfNeeded(): Promise<void> {
      if (!outdated || checking || reloading || isHidden()) return
      checking = true
      const marksBefore = marks
      try {
        const signedIn = await signedInId()
        if (signedIn === shownId()) {
          // Still this tab's account, unless another tab spoke meanwhile.
          if (marks === marksBefore) outdated = false
        } else if (!isHidden() && !isBusy()) {
          startReload()
        }
        // Hidden or busy by now: it stays marked and asks again next time.
      } catch {
        // No answer: it stays marked and asks again next time.
      } finally {
        checking = false
      }
    },

    /** The server refused a request for another account: reload now. */
    refused: startReload
  }
}
