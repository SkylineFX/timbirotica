import { toBani } from '../../shared/utils/money'
import { shopPriceFromCrawl, stockFromStatus, type CrawlEntry } from './crawl'

/** What the plan needs to know about a product in the shop. */
export interface ShopProduct {
  id: number
  name: string
  sku: string | null
  price: number
  stock: number
}

/**
 * When an update must stop for the owner's approval (chosen on 1 December
 * 2026). Shares are of all the products in the shop.
 */
export const UPDATE_LIMITS = {
  /** The middle price change, up or down. Catches a shift of most prices, however small each one is. */
  medianPriceChange: 0.02,
  /** A price change above this is a big one... */
  bigPriceChange: 0.3,
  /** ...and at most this share of the products may have one. */
  bigPriceChangeShare: 0.01,
  /** The share of products that may become available or unavailable, missing ones included. */
  stockChangeShare: 0.1,
  /** The share of products the crawl must find. */
  minCoverage: 0.9
} as const

/** A URL match needs at least this share of the shorter name's words in both names. */
const MIN_COMMON_WORDS = 0.5

// ---- Matching crawled products to the shop's

type MatchMethod = 'sku' | 'url' | 'name'

const slugOf = (text: string) => text.replace(/[^a-z0-9]+/g, '-')
const lettersAndDigits = (text: string) => text.replace(/[^a-z0-9]/g, '')
const normalized = (text: string) => text.trim().toLowerCase()

const wordsOf = (name: string): Set<string> =>
  new Set(
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 1)
  )

/** Whether two names could be the same product: at least half the words of the shorter one are in both. */
export function namesAgree(a: string, b: string): boolean {
  const first = wordsOf(a)
  const second = wordsOf(b)
  const shorter = Math.min(first.size, second.size)
  if (shorter === 0) return false
  const common = [...first].filter((word) => second.has(word)).length
  return common / shorter >= MIN_COMMON_WORDS
}

/** Products by key. Several products can share a key. */
class ProductKeys {
  private readonly products = new Map<string, Set<ShopProduct>>()

  add(key: string, product: ShopProduct) {
    if (!key) return
    const sharing = this.products.get(key)
    if (sharing) sharing.add(product)
    else this.products.set(key, new Set([product]))
  }

  get(key: string): ShopProduct[] {
    return [...(this.products.get(key) ?? [])]
  }
}

/** One product, or the products it could be and why that isn't clear. */
export type CrawlMatch =
  { product: ShopProduct; method: MatchMethod } | { couldBe: ShopProduct[]; reason: string }

/**
 * Returns a function that finds the shop product for a crawled one: by SKU
 * (exact, then with other separators), then by the SKU at the end of its URL,
 * and by name only when it has neither. Null when the shop doesn't have it.
 *
 * It never picks one of several products that fit. A URL match also needs
 * names that agree: a short SKU can be the end of another product's URL.
 */
export function createMatcher(products: readonly ShopProduct[]) {
  const bySku = new ProductKeys()
  const bySlug = new ProductKeys()
  const byLettersAndDigits = new ProductKeys()
  const byName = new ProductKeys()

  for (const product of products) {
    byName.add(normalized(product.name), product)
    const sku = normalized(product.sku ?? '')
    bySku.add(sku, product)
    bySlug.add(slugOf(sku), product)
    if (lettersAndDigits(sku).length >= 3) byLettersAndDigits.add(lettersAndDigits(sku), product)
  }

  /** The products for a code, from the strictest comparison that finds any. */
  const findByCode = (code: string): ShopProduct[] => {
    const short = lettersAndDigits(code)
    return (
      [
        bySku.get(code),
        bySlug.get(slugOf(code)),
        short.length >= 3 ? byLettersAndDigits.get(short) : []
      ].find((found) => found.length > 0) ?? []
    )
  }

  const resultOf = (found: ShopProduct[], method: MatchMethod): CrawlMatch =>
    found.length === 1
      ? { product: found[0]!, method }
      : { couldBe: found, reason: `its ${method} fits ${found.length} products` }

  return (entry: CrawlEntry): CrawlMatch | null => {
    const sku = normalized(entry.sku ?? '')
    const foundBySku = sku ? findByCode(sku) : []
    if (foundBySku.length > 0) return resultOf(foundBySku, 'sku')

    // The SKU is often the end of the URL: -855011-00-tw.html, -kh18606b.html
    const parts = normalized(entry.url?.split('/').pop() ?? '')
      .replace(/\.html$/, '')
      .split('-')
    for (let length = Math.min(5, parts.length - 1); length >= 1; length--) {
      const found = findByCode(parts.slice(-length).join('-'))
      if (found.length === 1 && !namesAgree(entry.name ?? '', found[0]!.name)) {
        return { couldBe: found, reason: 'its URL fits, but the names differ' }
      }
      if (found.length > 0) return resultOf(found, 'url')
    }

    // With a SKU or a URL that matched nothing, it's a new product.
    if (!sku && !entry.url) {
      const found = byName.get(normalized(entry.name ?? ''))
      if (found.length > 0) return resultOf(found, 'name')
    }
    return null
  }
}

// ---- The plan

export interface ProductUpdate {
  product: ShopProduct
  changes: { price?: number; stock?: number; sku?: string }
}

export interface CatalogPlan {
  /** Everything to save. Nothing is saved while this is worked out. */
  updates: ProductUpdate[]
  /** Crawled products the shop doesn't have, for the second spider. */
  unmatched: CrawlEntry[]
  /** Products not found in the crawl that become unavailable. Empty when the crawl finds too few. */
  missing: ShopProduct[]
  /**
   * Crawled products that aren't clearly one product. None of the products
   * they could be is changed because of them, or called missing.
   */
  unclear: { entry: CrawlEntry; couldBe: ShopProduct[]; reason: string }[]
  /** Crawled products that disagree about a product. What they disagree on stays as it is. */
  conflicts: { product: ShopProduct; reason: string }[]
  invalidPrices: { product: ShopProduct; value: string }[]
  unknownStatuses: { product: ShopProduct; status: string }[]
  stats: {
    products: number
    /** Different products the crawl found. */
    found: number
    /** Products not found in the crawl, available or not. */
    notFound: number
    matchedBy: Record<MatchMethod, number>
    priceChanges: number
    stockChanges: number
    skuChanges: number
    /** The middle price change of all the prices compared, unchanged ones included: 0.03 is 3% up. */
    medianPriceChange: number
    bigPriceChanges: number
  }
}

/**
 * A price change as a share of the old price. The difference is taken first, in
 * whole bani, so exactly 2% gives 0.02: 98.94 / 97 - 1 gives
 * 0.020000000000000018, which is over a 2% limit.
 */
export function priceChange(oldPrice: number, newPrice: number): number {
  const old = toBani(oldPrice)
  return old > 0 ? (toBani(newPrice) - old) / old : Number.POSITIVE_INFINITY
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

/** Keeps one entry for each address, the one with a SKU when there are several. */
export function withoutRepeatedUrls(entries: readonly CrawlEntry[]): CrawlEntry[] {
  const byKey = new Map<string, CrawlEntry>()
  for (const entry of entries) {
    const key = entry.url?.trim() || entry.sku?.trim() || entry.name?.trim()
    if (!key) continue
    const kept = byKey.get(key)
    if (!kept || (entry.sku && !kept.sku)) byKey.set(key, entry)
  }
  return [...byKey.values()]
}

const METHODS: readonly MatchMethod[] = ['sku', 'url', 'name']

const unique = <T>(values: readonly T[]): T[] => [...new Set(values)]

/**
 * Work out what a crawl changes in the shop, without saving anything.
 *
 * Everything the crawl says about a product is collected before anything is
 * decided, so the result never depends on the order of the crawl. What isn't
 * clear is listed and left as it is.
 */
export function planCatalogUpdate(
  products: readonly ShopProduct[],
  crawl: readonly CrawlEntry[]
): CatalogPlan {
  // 1. Which product each entry is. Repeated entries are kept: they can disagree.
  const findMatch = createMatcher(products)
  const matches = new Map<ShopProduct, { entry: CrawlEntry; method: MatchMethod }[]>()
  const unclear: CatalogPlan['unclear'] = []
  const unmatched: CrawlEntry[] = []

  for (const entry of crawl) {
    const match = findMatch(entry)
    if (!match) {
      unmatched.push(entry)
    } else if ('couldBe' in match) {
      unclear.push({ entry, ...match })
    } else {
      const found = matches.get(match.product)
      if (found) found.push({ entry, method: match.method })
      else matches.set(match.product, [{ entry, method: match.method }])
    }
  }

  const plan: CatalogPlan = {
    updates: [],
    unmatched: withoutRepeatedUrls(unmatched),
    missing: [],
    unclear,
    conflicts: [],
    invalidPrices: [],
    unknownStatuses: [],
    stats: {
      products: products.length,
      found: matches.size,
      notFound: 0,
      matchedBy: { sku: 0, url: 0, name: 0 },
      priceChanges: 0,
      stockChanges: 0,
      skuChanges: 0,
      medianPriceChange: 0,
      bigPriceChanges: 0
    }
  }
  const { stats } = plan

  // 2. What each product's entries agree on. A match by SKU is surer than one
  // by URL, and that one is surer than one by name, so only the surest count,
  // with the entries from their own pages: the same page can be crawled twice,
  // once without its SKU, and with another price.
  const changesOfPrice: number[] = []
  const planned = new Map<ShopProduct, ProductUpdate['changes']>()
  const wantedSkus = new Map<ShopProduct, string>()

  for (const [product, found] of matches) {
    const method = METHODS.find((best) => found.some((match) => match.method === best))!
    const pages = new Set(
      found.flatMap((match) => (match.method === method && match.entry.url?.trim()) || [])
    )
    const entries = found
      .filter((match) => match.method === method || pages.has(match.entry.url?.trim() ?? ''))
      .map(({ entry }) => entry)
    stats.matchedBy[method]++

    const prices = unique(entries.map((entry) => shopPriceFromCrawl(entry.price)))
    const stocks = unique(entries.map((entry) => stockFromStatus(entry.stock_status ?? '')))
    // They may be different products, so the whole product stays as it is.
    if (prices.length > 1 || stocks.length > 1) {
      const about = [prices.length > 1 && 'the price', stocks.length > 1 && 'the availability']
      plan.conflicts.push({
        product,
        reason: `${entries.length} crawled products disagree on ${about.filter(Boolean).join(' and ')}`
      })
      continue
    }

    const changes: ProductUpdate['changes'] = {}
    planned.set(product, changes)

    const price = prices[0]!
    if (price === null) {
      // A missing price too: a broken crawl without prices must not look fine.
      const values = unique(entries.map((entry) => JSON.stringify(entry.price) ?? 'no price'))
      plan.invalidPrices.push({ product, value: values.sort().join(', ') })
    } else {
      const change = priceChange(product.price, price)
      changesOfPrice.push(change)
      if (toBani(price) !== toBani(product.price)) {
        changes.price = price
        stats.priceChanges++
        if (Math.abs(change) > UPDATE_LIMITS.bigPriceChange) stats.bigPriceChanges++
      }
    }

    const stock = stocks[0]!
    const statuses = unique(entries.flatMap((entry) => entry.stock_status || []))
    if (stock === null && statuses.length > 0) {
      plan.unknownStatuses.push({ product, status: statuses.sort().join('", "') })
    } else if (stock !== null && stock !== product.stock) {
      changes.stock = stock
      stats.stockChanges++
    }

    const skus = unique(entries.flatMap((entry) => entry.sku?.trim() || []))
    if (skus.length > 1) {
      const reason = `different SKUs (${skus.sort().join(', ')}): its SKU stays`
      plan.conflicts.push({ product, reason })
    } else if (skus[0] && skus[0] !== product.sku) {
      wantedSkus.set(product, skus[0])
    }
  }

  // 3. A new SKU is saved only when no other product has it or wants it too.
  const claims = new ProductKeys()
  for (const product of products) claims.add(normalized(product.sku ?? ''), product)
  for (const [product, sku] of wantedSkus) claims.add(normalized(sku), product)
  for (const [product, sku] of wantedSkus) {
    const others = claims.get(normalized(sku)).filter((other) => other !== product)
    if (others.length > 0) {
      const ids = others.map(({ id }) => id).sort((a, b) => a - b)
      const reason = `SKU ${sku} is also for product ${ids.join(', ')}: its SKU stays`
      plan.conflicts.push({ product, reason })
    } else {
      planned.get(product)!.sku = sku
      stats.skuChanges++
    }
  }
  for (const [product, changes] of planned) {
    if (Object.keys(changes).length > 0) plan.updates.push({ product, changes })
  }

  // 4. What the crawl doesn't have. A product an unclear entry could be isn't missing.
  const seen = new Set([...matches.keys(), ...unclear.flatMap(({ couldBe }) => couldBe)])
  const notFound = products.filter((product) => !seen.has(product))
  stats.notFound = notFound.length
  if (coverage(plan) >= UPDATE_LIMITS.minCoverage) {
    for (const product of notFound.filter(({ stock }) => stock > 0)) {
      plan.missing.push(product)
      plan.updates.push({ product, changes: { stock: 0 } })
      stats.stockChanges++
    }
  }

  stats.medianPriceChange = median(changesOfPrice)
  return plan
}

/** The share of the shop's products the crawl found. */
export const coverage = ({ stats }: Pick<CatalogPlan, 'stats'>): number =>
  stats.products > 0 ? stats.found / stats.products : 0

const percent = (share: number): string => `${(share * 100).toFixed(1)}%`

/** Why the plan needs the owner's approval, or an empty list when it's within the limits. */
export function reasonsToStop(plan: Pick<CatalogPlan, 'stats'>): string[] {
  const { stats } = plan
  const reasons: string[] = []
  const share = (count: number) => (stats.products > 0 ? count / stats.products : 0)

  if (coverage(plan) < UPDATE_LIMITS.minCoverage) {
    reasons.push(
      `the crawl found ${stats.found} of ${stats.products} products (${percent(coverage(plan))}, at least ${percent(UPDATE_LIMITS.minCoverage)} expected)`
    )
  }
  if (Math.abs(stats.medianPriceChange) > UPDATE_LIMITS.medianPriceChange) {
    reasons.push(
      `the middle price change is ${percent(stats.medianPriceChange)} (at most ${percent(UPDATE_LIMITS.medianPriceChange)} up or down)`
    )
  }
  if (share(stats.bigPriceChanges) > UPDATE_LIMITS.bigPriceChangeShare) {
    reasons.push(
      `${stats.bigPriceChanges} prices change by more than ${percent(UPDATE_LIMITS.bigPriceChange)} (${percent(share(stats.bigPriceChanges))} of the products, at most ${percent(UPDATE_LIMITS.bigPriceChangeShare)})`
    )
  }
  if (share(stats.stockChanges) > UPDATE_LIMITS.stockChangeShare) {
    reasons.push(
      `${stats.stockChanges} products become available or unavailable (${percent(share(stats.stockChanges))}, at most ${percent(UPDATE_LIMITS.stockChangeShare)})`
    )
  }
  return reasons
}
