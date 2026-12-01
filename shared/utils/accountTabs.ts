/**
 * Keeps the account one tab shows the same as in the browser's other tabs.
 * Tabs tell each other whose account they show. One that hears about another
 * account asks the server, which decides.
 *
 * A tab asks, and changes, only while `canChange` allows it, so call `catchUp`
 * again once it does.
 */
interface AccountTabsOptions<Session> {
  /** The id of the account this tab shows, or null for a guest. */
  shownId: () => number | null
  /**
   * Whether the tab may change now. Not while it is hidden: each tab that
   * changes account sends about three requests, so many at once would reach
   * Cloudflare's limit (50 in 10 s for each IP address) and block the customer.
   * Not while it places an order or opens another page either: a reload would
   * lose the order's answer, or go back to the page the customer is leaving.
   */
  canChange: () => boolean
  /** Asks the server who is signed in. Throws when there is no answer. */
  readSession: () => Promise<Session>
  idOf: (session: Session) => number | null
  /** Whether the page on screen depends on who is signed in. */
  pageNeedsAccount: () => boolean
  /** Shows the session's account on this page. */
  show: (session: Session) => void
  /**
   * Loads the page again. A page that depends on who is signed in shows the
   * last account's orders, addresses and so on, and only a new load also
   * checks whether it may be shown.
   */
  reload: () => void
}

export function createAccountTabs<Session>({
  shownId,
  canChange,
  readSession,
  idOf,
  pageNeedsAccount,
  show,
  reload
}: AccountTabsOptions<Session>) {
  // Whether the server must be asked.
  let outdated = false
  let checkCount = 0
  let checksRunning = 0

  /** Asks the server if another tab made that necessary and this tab may change. */
  const catchUp = async (): Promise<void> => {
    if (!outdated || !canChange()) return
    outdated = false
    const check = ++checkCount
    checksRunning++
    const idBefore = shownId()
    // An answer is too old once a newer check has started, or someone signed
    // in or out in this tab.
    const isLatest = () => check === checkCount && idBefore === shownId()
    try {
      const session = await readSession()
      if (!isLatest() || idOf(session) === shownId()) return
      if (!canChange()) outdated = true
      else if (pageNeedsAccount()) reload()
      else show(session)
    } catch (error) {
      // No answer doesn't mean signed out: keep the screen, and ask again the
      // next time.
      console.error('Failed to check who is signed in', error)
      if (isLatest()) outdated = true
    } finally {
      checksRunning--
    }
  }

  return {
    catchUp,
    /**
     * Another tab shows this account (null: a guest). This only ever asks for
     * a check and never cancels one: that tab can be the one that is wrong. A
     * check already running may be answered with what was true before this.
     */
    hear: (id: number | null): Promise<void> => {
      if (id !== shownId() || checksRunning > 0) outdated = true
      return catchUp()
    }
  }
}
