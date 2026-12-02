/**
 * Every request a page sends to the shop's API names the account the page
 * shows, and the server refuses one whose account is no longer the one signed
 * in. A tab opened before someone signed in as another account, or signed out,
 * in another tab, then can't read or change that account: its request is
 * refused, and the page loads again. The browser adds the name
 * (plugins/account.client.ts), and server/middleware/session.ts checks it.
 *
 * A request without it is not checked: one made by the server while it renders
 * a page, or by a page loaded before this check existed.
 */

/** The request header that names the account a page shows. */
export const ACCOUNT_HEADER = 'x-account'

/** The message of a refused request. */
export const ACCOUNT_CHANGED_MESSAGE =
  'Contul afisat nu mai este cel conectat. Pagina se reincarca.'

/** The header's value for an account's id, or for a guest (null). */
export const accountHeaderValue = (id: number | null): string =>
  id === null ? 'guest' : String(id)

/** Whether a request that names `shown` may go ahead for the account signed in (null: nobody). */
export const shownAccountMatches = (shown: string, signedInId: number | null): boolean =>
  shown === accountHeaderValue(signedInId)

/**
 * Whether a request names the account: requests to the shop's own API, except
 * nuxt-auth-utils' session endpoints (/api/_auth/...), which a page reads to
 * learn who is signed in, and calls to sign out.
 */
export function namesShownAccount(url: URL, origin: string): boolean {
  return (
    url.origin === origin &&
    url.pathname.startsWith('/api/') &&
    !url.pathname.startsWith('/api/_auth/')
  )
}

interface ShownAccountOptions {
  /** The page's address, read at each request. */
  page: { href: string; origin: string }
  /** The id of the account the page shows, or null for a guest. */
  shownId: () => number | null
  /** The server refused a request because the account changed. */
  onRefused: () => void
}

/** `fetch`, with the account named on the requests that need it (see namesShownAccount). */
export function withShownAccount(
  send: typeof fetch,
  { page, shownId, onRefused }: ShownAccountOptions
): typeof fetch {
  return async (input, init) => {
    const request = input instanceof Request ? input : undefined
    const url = new URL(request?.url ?? String(input), page.href)
    if (!namesShownAccount(url, page.origin)) return send(input, init)

    const headers = new Headers(init?.headers ?? request?.headers)
    headers.set(ACCOUNT_HEADER, accountHeaderValue(shownId()))
    const response = await send(input, { ...init, headers })
    if (response.status === 409 && (await isAccountRefusal(response))) onRefused()
    return response
  }
}

/** Whether a 409 answer is the server's refusal of a request for another account. */
async function isAccountRefusal(response: Response): Promise<boolean> {
  try {
    // A copy, so the caller can still read the answer.
    const body: unknown = await response.clone().json()
    return (
      typeof body === 'object' &&
      body !== null &&
      'data' in body &&
      typeof body.data === 'object' &&
      body.data !== null &&
      'accountChanged' in body.data &&
      body.data.accountChanged === true
    )
  } catch {
    return false
  }
}
