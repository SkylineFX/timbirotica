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

/** A URL match counts only when at least this share of the shorter name's words is in both names. */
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

/** Products by key. A key two products share is kept as null: it can't tell them apart. */
class ProductKeys {
  private readonly products = new Map<string, ShopProduct | null>()

  add(key: string, product: ShopProduct) {
    if (!key) return
    const other = this.products.get(key)
    this.products.set(key, other === undefined || other === product ? product : null)
  }

  get(key: string): ShopProduct | undefined {
    return this.products.get(key) ?? undefined
  }
}

/**
 * Returns a function that finds the shop product for a crawled one: by SKU
 * (exact, then with other separators), then by the SKU at the end of its URL,
 * and by name only when it has neither. `doubtful` marks a URL match whose
 * names don't agree: a short SKU can also be the end of another product's URL.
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

  const findByCode = (code: string): ShopProduct | undefined => {
    const short = lettersAndDigits(code)
    return (
      bySku.get(code) ??
      bySlug.get(slugOf(code)) ??
      (short.length >= 3 ? byLettersAndDigits.get(short) : undefined)
    )
  }

  return (
    entry: CrawlEntry
  ): { product: ShopProduct; method: MatchMethod; doubtful: boolean } | null => {
    const sku = normalized(entry.sku ?? '')
    const bySkuMatch = sku ? findByCode(sku) : undefined
    if (bySkuMatch) return { product: bySkuMatch, method: 'sku', doubtful: false }

    // The SKU is often the end of the URL: -855011-00-tw.html, -kh18606b.html
    const parts = normalized(entry.url?.split('/').pop() ?? '')
      .replace(/\.html$/, '')
      .split('-')
    for (let length = Math.min(5, parts.length - 1); length >= 1; length--) {
      const product = findByCode(parts.slice(-length).join('-'))
      if (product) {
        return { product, method: 'url', doubtful: !namesAgree(entry.name ?? '', product.name) }
      }
    }

    // With a SKU or a URL that matched nothing, it's a new product.
    if (!sku && !entry.url) {
      const product = byName.get(normalized(entry.name ?? ''))
      if (product) return { product, method: 'name', doubtful: false }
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
  /** Listed for a look, and left as they are. */
  doubtful: { entry: CrawlEntry; product: ShopProduct }[]
  conflicts: { product: ShopProduct; reason: string }[]
  invalidPrices: { product: ShopProduct; value: unknown }[]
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

/** A price change as a share of the old price. */
export const priceChange = (oldPrice: number, newPrice: number): number =>
  oldPrice > 0 ? toBani(newPrice) / toBani(oldPrice) - 1 : Number.POSITIVE_INFINITY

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

/** Work out what a crawl changes in the shop, without saving anything. */
export function planCatalogUpdate(
  products: readonly ShopProduct[],
  crawl: readonly CrawlEntry[]
): CatalogPlan {
  const findMatch = createMatcher(products)
  const matches = new Map<ShopProduct, { entry: CrawlEntry; method: MatchMethod }[]>()
  const doubtful: CatalogPlan['doubtful'] = []
  const unmatched: CrawlEntry[] = []

  for (const entry of withoutRepeatedUrls(crawl)) {
    const match = findMatch(entry)
    if (!match) unmatched.push(entry)
    else if (match.doubtful) doubtful.push({ entry, product: match.product })
    else {
      const found = matches.get(match.product) ?? []
      matches.set(match.product, [...found, { entry, method: match.method }])
    }
  }

  const plan: CatalogPlan = {
    updates: [],
    unmatched,
    missing: [],
    doubtful,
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
  const changesOfPrice: number[] = []
  const skuOwners = new Map<string, ShopProduct>()
  for (const product of products) if (product.sku) skuOwners.set(normalized(product.sku), product)

  for (const [product, found] of matches) {
    // A match by SKU is surer than one by URL. Two equally sure entries that
    // disagree leave the product as it is.
    const bySku = found.filter((match) => match.method === 'sku')
    const candidates = bySku.length > 0 ? bySku : found
    const { entry, method } = candidates[0]!
    stats.matchedBy[method]++

    const answers = candidates.map(({ entry: candidate }) =>
      JSON.stringify([
        shopPriceFromCrawl(candidate.price),
        stockFromStatus(candidate.stock_status ?? '')
      ])
    )
    if (new Set(answers).size > 1) {
      plan.conflicts.push({ product, reason: `${candidates.length} crawled products disagree` })
      continue
    }

    const changes: ProductUpdate['changes'] = {}

    const price = shopPriceFromCrawl(entry.price)
    if (price !== null) {
      const change = priceChange(product.price, price)
      changesOfPrice.push(change)
      if (toBani(price) !== toBani(product.price)) {
        changes.price = price
        stats.priceChanges++
        if (Math.abs(change) > UPDATE_LIMITS.bigPriceChange) stats.bigPriceChanges++
      }
    } else {
      // A missing price too: a broken crawl without prices must not look fine.
      plan.invalidPrices.push({ product, value: entry.price })
    }

    if (entry.stock_status) {
      const stock = stockFromStatus(entry.stock_status)
      if (stock === null) {
        plan.unknownStatuses.push({ product, status: entry.stock_status })
      } else if (stock !== product.stock) {
        changes.stock = stock
        stats.stockChanges++
      }
    }

    const sku = entry.sku?.trim()
    if (sku && sku !== product.sku) {
      const owner = skuOwners.get(normalized(sku))
      if (owner && owner !== product) {
        plan.conflicts.push({ product, reason: `SKU ${sku} belongs to product ${owner.id}` })
      } else {
        changes.sku = sku
        skuOwners.set(normalized(sku), product)
        stats.skuChanges++
      }
    }

    if (Object.keys(changes).length > 0) plan.updates.push({ product, changes })
  }

  // A doubtful match still means the crawl may have the product, so it isn't missing.
  const seen = new Set<ShopProduct>([...matches.keys(), ...doubtful.map(({ product }) => product)])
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
