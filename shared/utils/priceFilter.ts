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

// "1.200" and "1.200.000": dots between groups of three digits, as the shop
// writes thousands. "0.125" isn't one.
const DOTTED_THOUSANDS = /^[1-9]\d{0,2}(\.\d{3})+$/

/**
 * Reads a price as shoppers type it: "12", "12,5", "12.5", "1.200" and
 * "1.200,50". NaN when it isn't a price.
 */
export function parsePriceText(text: string): number {
  const plain = text.replace(/\s|lei/gi, '')
  if (plain.includes(',')) return Number(plain.replace(/\./g, '').replace(',', '.'))
  return Number(DOTTED_THOUSANDS.test(plain) ? plain.replace(/\./g, '') : plain)
}
