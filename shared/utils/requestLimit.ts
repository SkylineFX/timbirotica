/** How long a cart or favorites request may take, its retry and its whole answer included. */
export const REQUEST_LIMIT_MS = 15_000

/**
 * Stops a request once REQUEST_LIMIT_MS have passed: `$fetch(url, { signal:
 * requestLimit() })`. Cart and favorites requests wait for each other, so one
 * that never ends would hold up the ones after it.
 *
 * Don't use $fetch's own `timeout` for this. It stops counting as soon as the
 * first answer starts, so it doesn't limit the automatic retry of a failed GET
 * or an answer that stalls halfway (ofetch 1.5.1).
 */
export const requestLimit = (): AbortSignal => AbortSignal.timeout(REQUEST_LIMIT_MS)
