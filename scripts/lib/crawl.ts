import { fromBani, isWholeBani, toBani } from '../../shared/utils/money'

/**
 * The shop sells at this percentage of the crawled price, rounded to the ban.
 * It applies to price updates and to new products, so change it only here. The
 * next update moves every price, and stops for approval only when they move by
 * more than 2% (UPDATE_LIMITS): 97 to 96 is about 1%, and goes through.
 */
export const SHOP_PRICE_PERCENT = 97

/** A product as the spiders save it. */
export interface CrawlEntry {
  category?: string
  subcategory?: string
  sku?: string
  name?: string
  url?: string
  image_url?: string
  price?: unknown
  stock_status?: string
}

/**
 * The shop price for a crawled price, or null when it isn't clearly a price
 * above 0: empty, zero, negative, or not a number.
 *
 * The spiders save prices as numbers or as texts such as "12.50". A price with
 * a comma or with parts of a ban is refused, as a text or as a number: 1.234
 * can mean 1,23 lei or 1234 lei. A floating-point tail is fine.
 */
export function shopPriceFromCrawl(value: unknown): number | null {
  let lei: number
  if (typeof value === 'number') {
    lei = value
  } else if (typeof value === 'string' && /^\d+(\.\d{1,2})?$/.test(value.trim())) {
    lei = Number(value)
  } else {
    return null
  }
  if (!Number.isFinite(lei) || lei <= 0 || !isWholeBani(lei)) return null

  const bani = Math.round((toBani(lei) * SHOP_PRICE_PERCENT) / 100)
  return bani > 0 && Number.isSafeInteger(bani) ? fromBani(bani) : null
}

const STOCK_BY_STATUS = new Map([
  ['in stoc', 1],
  ['stoc limitat', 1],
  ['produs momentan indisponibil', 0],
  ['nu este in stoc', 0]
])

/** 1 (available) or 0 for a crawled status, or null for one the shop doesn't know. */
export const stockFromStatus = (status: string): number | null =>
  STOCK_BY_STATUS.get(status.trim().toLowerCase()) ?? null
