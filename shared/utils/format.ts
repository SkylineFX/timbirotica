// Formatting for pages, documents and emails (order pages, proforma, order
// emails). The server runs in UTC on Cloudflare Workers, so dates must name
// the shop's time zone explicitly; otherwise an order placed just after
// midnight in Romania shows the previous day, and a page rendered on the
// server shows a different date or time than the browser.

export const SHOP_TIME_ZONE = 'Europe/Bucharest'

const dateFormat = new Intl.DateTimeFormat('ro-RO', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: SHOP_TIME_ZONE
})

const longDateFormat = new Intl.DateTimeFormat('ro-RO', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: SHOP_TIME_ZONE
})

const dateTimeFormat = new Intl.DateTimeFormat('ro-RO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: SHOP_TIME_ZONE
})

const amountFormat = new Intl.NumberFormat('ro-RO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

/** Date in Romanian time, e.g. "17.11.2026". */
export const formatShopDate = (date: Date | string | number): string =>
  dateFormat.format(new Date(date))

/** Date with the month's name in Romanian time, e.g. "17 noiembrie 2026". */
export const formatShopLongDate = (date: Date | string | number): string =>
  longDateFormat.format(new Date(date))

/** Date and time in Romanian time, e.g. "17 nov. 2026, 00:30". */
export const formatShopDateTime = (date: Date | string | number): string =>
  dateTimeFormat.format(new Date(date))

/** Amount with two decimals and Romanian separators, e.g. "1.199,40". */
export const formatAmount = (amount: number): string => amountFormat.format(amount)

/** Amount in lei, e.g. "1.199,40 RON". */
export const formatRon = (amount: number): string => `${formatAmount(amount)} RON`

/**
 * A count with its noun in Romanian, given as one and as many. Romanian puts
 * "de" between a number and its noun from 20 up, unless the number ends in 01
 * to 19 ("101 produse", "120 de produse").
 */
export const formatCount = (count: number, one: string, many: string): string => {
  const shown = count.toLocaleString('ro-RO')
  if (count === 1) return `${shown} ${one}`
  const lastTwo = count % 100
  return count !== 0 && (lastTwo === 0 || lastTwo >= 20)
    ? `${shown} de ${many}`
    : `${shown} ${many}`
}

/** A product count: "1 produs", "5 produse", "194 de produse". */
export const formatProductCount = (count: number): string => formatCount(count, 'produs', 'produse')
