/**
 * Recently viewed products: a list of product ids kept in the visitor's
 * browser (localStorage), newest first. The shop's server never saves it;
 * the product page sends the ids only to look the products up.
 */

/** Where the list is saved in localStorage. */
export const RECENTLY_VIEWED_KEY = 'recently-viewed'

/**
 * The most products the list keeps, and the most ids one lookup takes. Each
 * id is a bound parameter, far under D1's 100.
 */
export const RECENTLY_VIEWED_MAX = 12

const isProductId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0

/** The list with `id` first, without an older copy of it, cut to the maximum. */
export function addRecentlyViewed(ids: number[], id: number): number[] {
  if (!isProductId(id)) return ids
  return [id, ...ids.filter((saved) => saved !== id)].slice(0, RECENTLY_VIEWED_MAX)
}

/**
 * The list saved in localStorage, or an empty one when it is missing or
 * damaged. Anything that isn't a product id is dropped.
 */
export function parseRecentlyViewed(saved: string | null): number[] {
  if (!saved) return []
  let value: unknown
  try {
    value = JSON.parse(saved)
  } catch {
    return []
  }
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter(isProductId))].slice(0, RECENTLY_VIEWED_MAX)
}

/**
 * The ids of a lookup such as ?ids=12,5,7: whole positive numbers only,
 * repeated ones dropped, at most RECENTLY_VIEWED_MAX kept.
 */
export function parseProductIds(value: unknown): number[] {
  if (value === undefined || value === null) return []
  const ids = String(value)
    .split(',')
    .map((part) => part.trim())
    .filter((part) => /^[1-9]\d{0,15}$/.test(part))
    .map(Number)
    .filter(isProductId)
  return [...new Set(ids)].slice(0, RECENTLY_VIEWED_MAX)
}
