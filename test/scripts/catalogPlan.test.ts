import { describe, it, expect } from 'vitest'
import { fromBani, toBani } from '~~/shared/utils/money'
import {
  coverage,
  createMatcher,
  namesAgree,
  planCatalogUpdate,
  reasonsToStop,
  UPDATE_LIMITS,
  withoutRepeatedUrls,
  type CatalogPlan,
  type ShopProduct
} from '~~/scripts/lib/catalogPlan'
import type { CrawlEntry } from '~~/scripts/lib/crawl'

const product = (id: number, change: Partial<ShopProduct> = {}): ShopProduct => ({
  id,
  name: `Caiet mecanic numarul ${id}`,
  sku: `SKU-${id}X`,
  price: 97,
  stock: 1,
  ...change
})

/** The crawled entry that leaves a product as it is: 100 x 0.97 = 97. */
const entry = (of: ShopProduct, change: Partial<CrawlEntry> = {}): CrawlEntry => ({
  name: of.name,
  sku: of.sku ?? undefined,
  url: `https://example.com/p/produs-${of.id}.html`,
  price: 100,
  stock_status: of.stock > 0 ? 'in stoc' : 'nu este in stoc',
  ...change
})

const shop = (count: number) => Array.from({ length: count }, (_, i) => product(i + 1))

describe('createMatcher', () => {
  const pen = product(1, { name: 'Pix corector 10g Kores', sku: 'KO83301' })
  const tape = product(2, { name: 'Banda adeziva 19mm Scotch', sku: '855011.00.TW' })
  const ruler = product(3, { name: 'Rigla plastic 30cm', sku: 'R30' })
  const find = createMatcher([pen, tape, ruler])

  it('matches the SKU exactly, or written with other separators', () => {
    expect(find({ sku: ' ko83301 ' })).toEqual({ product: pen, method: 'sku', doubtful: false })
    expect(find({ sku: '855011-00-tw' })?.product).toBe(tape)
    expect(find({ sku: '85501100TW' })?.product).toBe(tape)
  })

  it('matches the SKU at the end of the URL when the names agree', () => {
    const url = 'https://example.com/p/banda-adeziva-19mm-855011-00-tw.html'
    expect(find({ name: 'BANDA ADEZIVA 19 MM SCOTCH', url })).toEqual({
      product: tape,
      method: 'url',
      doubtful: false
    })
  })

  it('marks a short SKU that ends another product’s URL as doubtful', () => {
    const url = 'https://example.com/p/toner-negru-imprimanta-r30.html'
    expect(find({ name: 'Toner negru imprimanta', url })).toMatchObject({
      product: ruler,
      doubtful: true
    })
    expect(find({ url })).toMatchObject({ product: ruler, doubtful: true })
  })

  it('prefers the SKU over the URL', () => {
    const url = 'https://example.com/p/banda-855011-00-tw.html'
    expect(find({ name: pen.name, sku: 'KO83301', url })?.product).toBe(pen)
  })

  it('uses the name only when there is neither a SKU nor a URL', () => {
    expect(find({ name: 'pix corector 10g kores' })).toMatchObject({ product: pen, method: 'name' })
    expect(find({ name: pen.name, sku: 'ALTUL-99' })).toBeNull()
    expect(find({ name: pen.name, url: 'https://example.com/p/pix-nou-xy99z.html' })).toBeNull()
  })

  it('refuses to choose between two products with the same code', () => {
    const first = product(4, { sku: 'AB-12' })
    const second = product(5, { sku: 'AB12' })
    const findBoth = createMatcher([first, second])
    expect(findBoth({ sku: 'AB-12' })?.product).toBe(first)
    expect(findBoth({ sku: 'ab12' })?.product).toBe(second)
    // "a/b12" is neither, and its letters and digits fit both.
    expect(findBoth({ sku: 'a/b12' })).toBeNull()
  })

  it('finds nothing for an empty entry', () => {
    expect(find({})).toBeNull()
    expect(find({ sku: '', url: '', name: '' })).toBeNull()
    expect(createMatcher([product(1, { sku: null })])({ sku: '' })).toBeNull()
  })
})

describe('namesAgree', () => {
  it('ignores case, diacritics and small differences', () => {
    expect(namesAgree('BIBLIORAFT 5CM NEGRU LEITZ', 'Bibliorăft 5mm negru Leitz')).toBe(true)
    expect(namesAgree('Roller Faber-Castel', 'ROLLER FABER-CASTELL')).toBe(true)
  })

  it('needs half the words of the shorter name', () => {
    expect(namesAgree('Rigla plastic', 'Toner negru plastic')).toBe(true)
    expect(namesAgree('Rigla plastic 30cm', 'Toner negru plastic')).toBe(false)
    expect(namesAgree('', 'Toner')).toBe(false)
  })
})

describe('withoutRepeatedUrls', () => {
  it('keeps the entry with a SKU', () => {
    const url = 'https://example.com/p/1.html'
    expect(withoutRepeatedUrls([{ url }, { url, sku: 'A1' }, { url, sku: 'A2' }, {}])).toEqual([
      { url, sku: 'A1' }
    ])
  })
})

describe('planCatalogUpdate', () => {
  it('changes nothing for a crawl the shop already has', () => {
    const products = shop(10)
    const plan = planCatalogUpdate(
      products,
      products.map((p) => entry(p))
    )
    expect(plan.updates).toEqual([])
    expect(plan.stats).toMatchObject({ found: 10, notFound: 0, medianPriceChange: 0 })
    expect(reasonsToStop(plan)).toEqual([])
  })

  it('sets the price (3% below the crawl), availability and SKU that changed', () => {
    const products = shop(10)
    const crawl = products.map((p) => entry(p))
    crawl[0] = entry(products[0]!, { price: '110', stock_status: 'nu este in stoc' })
    crawl[1] = entry(products[1]!, { sku: 'sku2x' })
    const plan = planCatalogUpdate(products, crawl)

    expect(plan.updates).toEqual([
      { product: products[0], changes: { price: 106.7, stock: 0 } },
      { product: products[1], changes: { sku: 'sku2x' } }
    ])
    expect(plan.stats).toMatchObject({ priceChanges: 1, stockChanges: 1, skuChanges: 1 })
  })

  it('keeps the old price when the new one is missing or invalid, and lists it', () => {
    const products = shop(10)
    const crawl = products.map((p) => entry(p))
    crawl[0] = entry(products[0]!, { price: '0' })
    crawl[1] = entry(products[1]!, { price: undefined })
    crawl[2] = entry(products[2]!, { price: null, stock_status: 'nu este in stoc' })
    const plan = planCatalogUpdate(products, crawl)

    expect(plan.invalidPrices.map(({ product: p }) => p.id)).toEqual([1, 2, 3])
    expect(plan.updates).toEqual([{ product: products[2], changes: { stock: 0 } }])
  })

  it('keeps the old availability for an unknown status, and lists it', () => {
    const products = shop(10)
    const crawl = products.map((p) => entry(p))
    crawl[0] = entry(products[0]!, { stock_status: 'la comanda' })
    const plan = planCatalogUpdate(products, crawl)
    expect(plan.unknownStatuses).toEqual([{ product: products[0], status: 'la comanda' }])
    expect(plan.updates).toEqual([])
  })

  it('exports products the shop does not have', () => {
    const products = shop(10)
    const added: CrawlEntry = { name: 'Produs nou', sku: 'NOU-1', price: 5 }
    const plan = planCatalogUpdate(products, [...products.map((p) => entry(p)), added])
    expect(plan.unmatched).toEqual([added])
  })

  it('leaves a doubtful match as it is, and does not call it missing', () => {
    const products = [...shop(19), product(20, { name: 'Rigla plastic', sku: 'R30' })]
    const crawl = products.slice(0, 19).map((p) => entry(p))
    const url = 'https://example.com/p/toner-negru-r30.html'
    const plan = planCatalogUpdate(products, [...crawl, { name: 'Toner negru', url, price: 900 }])

    expect(plan.doubtful.map(({ product: p }) => p.id)).toEqual([20])
    expect(plan.updates).toEqual([])
    expect(plan.missing).toEqual([])
    expect(plan.unmatched).toEqual([])
  })

  it('leaves a product two equally sure entries disagree on, and lists it', () => {
    const products = shop(10)
    const crawl = products.map((p) => entry(p))
    const other = entry(products[0]!, { price: 150, url: 'https://example.com/p/alta.html' })
    const plan = planCatalogUpdate(products, [...crawl, other])
    expect(plan.conflicts.map(({ product: p }) => p.id)).toEqual([1])
    expect(plan.updates).toEqual([])
  })

  it('trusts a match by SKU over one by URL', () => {
    const products = shop(10)
    const byUrl: CrawlEntry = {
      name: products[0]!.name,
      url: 'https://example.com/p/caiet-sku-1x.html',
      price: 500
    }
    const plan = planCatalogUpdate(products, [byUrl, ...products.map((p) => entry(p))])
    expect(plan.updates).toEqual([])
    expect(plan.conflicts).toEqual([])
    expect(plan.stats.matchedBy).toEqual({ sku: 10, url: 0, name: 0 })
  })

  it('gives a new SKU to one product only, and lists the other', () => {
    const products = shop(10)
    const crawl = products.map((p) => entry(p))
    // Both are matched by the old SKU at the end of their URL.
    for (const n of [0, 1]) {
      const url = `https://example.com/p/caiet-sku-${n + 1}x.html`
      crawl[n] = entry(products[n]!, { sku: 'NOU-77', url, price: 110 })
    }
    const plan = planCatalogUpdate(products, crawl)

    expect(plan.conflicts).toEqual([
      { product: products[1], reason: 'SKU NOU-77 belongs to product 1' }
    ])
    // The second one still gets its price.
    expect(plan.updates).toEqual([
      { product: products[0], changes: { price: 106.7, sku: 'NOU-77' } },
      { product: products[1], changes: { price: 106.7 } }
    ])
  })

  describe('products missing from the crawl', () => {
    it('become unavailable when the crawl finds at least 90%', () => {
      const products = shop(20)
      products[18]!.stock = 0
      const plan = planCatalogUpdate(
        products,
        products.slice(0, 18).map((p) => entry(p))
      )

      expect(coverage(plan)).toBe(0.9)
      // Product 19 was already unavailable.
      expect(plan.missing.map((p) => p.id)).toEqual([20])
      expect(plan.updates).toEqual([{ product: products[19], changes: { stock: 0 } }])
      expect(plan.stats).toMatchObject({ notFound: 2, stockChanges: 1 })
    })

    it('stay as they are below that, so --force on a partial crawl cannot hide them', () => {
      const products = shop(20)
      const plan = planCatalogUpdate(
        products,
        products.slice(0, 17).map((p) => entry(p))
      )
      expect(plan.missing).toEqual([])
      expect(plan.updates).toEqual([])
      expect(plan.stats.notFound).toBe(3)
      expect(reasonsToStop(plan)).toHaveLength(1)
    })

    it('become available again when a later crawl finds them in stock', () => {
      const products = shop(10)
      products[0]!.stock = 0
      const crawl = products.map((p) => entry(p, { stock_status: 'in stoc' }))
      expect(planCatalogUpdate(products, crawl).updates).toEqual([
        { product: products[0], changes: { stock: 1 } }
      ])
    })
  })
})

describe('reasonsToStop', () => {
  const plan = (change: Partial<CatalogPlan['stats']>): Pick<CatalogPlan, 'stats'> => ({
    stats: {
      products: 10000,
      found: 9800,
      notFound: 200,
      matchedBy: { sku: 9800, url: 0, name: 0 },
      priceChanges: 0,
      stockChanges: 0,
      skuChanges: 0,
      medianPriceChange: 0,
      bigPriceChanges: 0,
      ...change
    }
  })

  it('has the limits the owner chose', () => {
    expect(UPDATE_LIMITS).toEqual({
      medianPriceChange: 0.02,
      bigPriceChange: 0.3,
      bigPriceChangeShare: 0.01,
      stockChangeShare: 0.1,
      minCoverage: 0.9
    })
  })

  it.each([
    ['median price change up', { medianPriceChange: 0.02 }, { medianPriceChange: 0.0201 }],
    ['median price change down', { medianPriceChange: -0.02 }, { medianPriceChange: -0.0201 }],
    ['big price changes', { bigPriceChanges: 100 }, { bigPriceChanges: 101 }],
    ['availability changes', { stockChanges: 1000 }, { stockChanges: 1001 }],
    ['products found', { found: 9000 }, { found: 8999 }]
  ])('stops just over the limit, not at it: %s', (_, atLimit, overLimit) => {
    expect(reasonsToStop(plan(atLimit))).toEqual([])
    expect(reasonsToStop(plan(overLimit))).toHaveLength(1)
  })

  it('gives every reason at once', () => {
    expect(
      reasonsToStop(
        plan({ found: 10, medianPriceChange: 1, bigPriceChanges: 5000, stockChanges: 5000 })
      )
    ).toHaveLength(4)
  })

  it('stops for an empty shop or an empty crawl', () => {
    expect(reasonsToStop(planCatalogUpdate([], []))).toHaveLength(1)
    expect(reasonsToStop(planCatalogUpdate(shop(10), []))).toHaveLength(1)
  })
})

describe('broken crawls', () => {
  const products = shop(1000).map((p) => ({ ...p, price: fromBani(toBani(p.id * 0.97 + 5)) }))
  const crawlOf = (change: (p: ShopProduct) => Partial<CrawlEntry>) =>
    products.map((p) => entry(p, { price: p.price / 0.97, ...change(p) }))
  const reasons = (crawl: CrawlEntry[]) => reasonsToStop(planCatalogUpdate(products, crawl))

  it('passes a normal crawl', () => {
    expect(reasons(crawlOf(() => ({})))).toEqual([])
  })

  it('stops when every price moves by 3%, as without the 0.97 rule', () => {
    const crawl = crawlOf((p) => ({ price: p.price / 0.97 / 0.97 }))
    expect(reasons(crawl)).toEqual([expect.stringContaining('the middle price change is 3.1%')])
  })

  it('stops when every price is halved', () => {
    expect(reasons(crawlOf((p) => ({ price: p.price / 0.97 / 2 })))).toHaveLength(2)
  })

  it('stops when 2% of the prices are ten times higher', () => {
    const crawl = crawlOf((p) => (p.id % 50 === 0 ? { price: (p.price / 0.97) * 10 } : {}))
    expect(reasons(crawl)).toEqual([expect.stringContaining('20 prices change by more than 30.0%')])
  })

  it('stops when everything is out of stock', () => {
    expect(reasons(crawlOf(() => ({ stock_status: 'nu este in stoc' })))).toHaveLength(1)
  })

  it('stops when half the crawl is missing', () => {
    expect(reasons(crawlOf(() => ({})).slice(0, 500))).toHaveLength(1)
  })

  it('saves no price when every price is empty', () => {
    const plan = planCatalogUpdate(
      products,
      crawlOf(() => ({ price: '' }))
    )
    expect(plan.updates).toEqual([])
    expect(plan.invalidPrices).toHaveLength(1000)
  })
})
