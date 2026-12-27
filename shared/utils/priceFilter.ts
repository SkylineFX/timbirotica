// The listing's price filter (minPrice, maxPrice in the address). A price the
// shopper set stays when they move to another category, even where it narrows
// nothing (the owner's choice, December 2026); only values that make no sense
// are dropped.

type QueryValue = string | null | (string | null)[] | undefined

const readPrice = (value: QueryValue): { num: number; raw: string } | null | 'invalid' => {
  if (value == null) return null
  if (typeof value !== 'string') return 'invalid'
  const raw = value.trim()
  if (!raw) return null
  const num = Number(raw)
  return Number.isFinite(num) && num >= 0 ? { num, raw } : 'invalid'
}

/**
 * The price limits to keep: a limit that isn't a number from 0 up is dropped,
 * and both are dropped when the minimum is above the maximum.
 */
export function cleanPriceQuery(
  minPrice: QueryValue,
  maxPrice: QueryValue
): { minPrice?: string; maxPrice?: string } {
  const min = readPrice(minPrice)
  const max = readPrice(maxPrice)
  if (min && min !== 'invalid' && max && max !== 'invalid' && min.num > max.num) {
    return {}
  }
  return {
    ...(min && min !== 'invalid' ? { minPrice: min.raw } : {}),
    ...(max && max !== 'invalid' ? { maxPrice: max.raw } : {})
  }
}
