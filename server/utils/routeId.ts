import type { H3Event } from 'h3'

/**
 * A row id from the address: a whole number above 0, written only with digits.
 * Undefined for anything else. `Number()` and `parseInt()` aren't enough:
 * "abc" gives NaN, which fails in the database with a 500, and "12abc" and
 * "1e3" would reach another row than the one in the address.
 */
export function parseRouteId(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

/** The [id] in the address, or a 400 with `message` when it isn't a valid id. */
export function requireRouteId(event: H3Event, message = 'ID invalid.'): number {
  const id = parseRouteId(getRouterParam(event, 'id'))
  if (id === undefined) throw createError({ statusCode: 400, message })
  return id
}
