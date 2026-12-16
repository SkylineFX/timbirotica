// Formatting for pages, documents and emails (order pages, proforma, order
// emails). The server runs in UTC on Cloudflare Workers, so dates must name
// the shop's time zone explicitly; otherwise an order placed just after
// midnight in Romania shows the previous day, and a page rendered on the
// server shows a different date or time than the browser.

export const SHOP_TIME_ZONE = 'Europe/Bucharest'
export const PICKUP_CUTOFF_HOUR = 14

const WEEKDAYS_RO = ['duminica', 'luni', 'marti', 'miercuri', 'joi', 'vineri', 'sambata'] as const

const shopClockFormat = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
  timeZone: SHOP_TIME_ZONE
})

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

/**
 * Earliest personal-pickup date in Romanian time, excluding Saturday and Sunday:
 * +2 working days if ordered on a weekday before 14:00 Bucharest time, or +3
 * working days otherwise (weekday from 14:00 onward, Saturday, or Sunday).
 * Returns e.g. "Incepand de joi 18.12.2026".
 */
export const formatPickupReadyDate = (now: Date = new Date()): string => {
  const parts = shopClockFormat.formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0)
  const d = new Date(Date.UTC(part('year'), part('month') - 1, part('day')))
  const hour = part('hour') % 24
  const startDay = d.getUTCDay()
  const isWeekday = startDay >= 1 && startDay <= 5
  let remaining = isWeekday && hour < PICKUP_CUTOFF_HOUR ? 2 : 3
  while (remaining > 0) {
    d.setUTCDate(d.getUTCDate() + 1)
    const day = d.getUTCDay()
    if (day >= 1 && day <= 5) remaining--
  }
  const weekday = WEEKDAYS_RO[d.getUTCDay()]!
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `Incepand de ${weekday} ${dd}.${mm}.${d.getUTCFullYear()}`
}

/** Amount with two decimals and Romanian separators, e.g. "1.199,40". */
export const formatAmount = (amount: number): string => amountFormat.format(amount)

/** Amount in lei, e.g. "1.199,40 RON". */
export const formatRon = (amount: number): string => `${formatAmount(amount)} RON`

/**
 * A product count in Romanian: "1 produs", "5 produse", "194 de produse".
 * Romanian puts "de" between a number and its noun from 20 up, unless the
 * number ends in 01 to 19 ("101 produse", "120 de produse").
 */
export const formatProductCount = (count: number): string => {
  const shown = count.toLocaleString('ro-RO')
  if (count === 1) return `${shown} produs`
  const lastTwo = count % 100
  return count !== 0 && (lastTwo === 0 || lastTwo >= 20)
    ? `${shown} de produse`
    : `${shown} produse`
}
