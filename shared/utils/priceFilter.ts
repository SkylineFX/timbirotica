// The listing's price filter (minPrice, maxPrice in the address). A price the
// shopper set stays when they move to another category, even where it narrows
// nothing (the owner's choice, December 2026); only values that make no sense
// are dropped.

type QueryValue = string | null | (string | null)[] | undefined

const readPrice = (value: QueryValue): number | null | 'invalid' => {
  if (value == null || value === '') return null
  if (typeof value !== 'string') return 'invalid'
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : 'invalid'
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
  if (typeof min === 'number' && typeof max === 'number' && min > max) return {}
  return {
    ...(typeof min === 'number' ? { minPrice: minPrice as string } : {}),
    ...(typeof max === 'number' ? { maxPrice: maxPrice as string } : {})
  }
}
