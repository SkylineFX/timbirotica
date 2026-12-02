import type { H3Event } from 'h3'
import {
  ACCOUNT_CHANGED_MESSAGE,
  ACCOUNT_HEADER,
  shownAccountMatches
} from '~~/shared/utils/shownAccount'
import { hasSessionCookie } from './sessionValidation'

/**
 * Refuses a request made by a page that shows another account than the one
 * signed in now (shared/utils/shownAccount.ts), with a 409 whose
 * `data.accountChanged` tells the page to load again. Run it after
 * validateUserSession, so a session signed out there counts as nobody.
 */
export async function requireShownAccount(event: H3Event): Promise<void> {
  const shown = getRequestHeader(event, ACCOUNT_HEADER)
  if (shown === undefined) return

  // getUserSession would create a session cookie for a request without one.
  const signedInId = hasSessionCookie(event)
    ? ((await getUserSession(event)).user?.id ?? null)
    : null
  if (shownAccountMatches(shown, signedInId)) return

  throw createError({
    statusCode: 409,
    message: ACCOUNT_CHANGED_MESSAGE,
    data: { accountChanged: true }
  })
}
