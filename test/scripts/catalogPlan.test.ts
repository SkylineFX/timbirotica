import { describe, it, expect } from 'vitest'
import { fromBani } from '~~/shared/utils/money'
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
import { shopPriceFromCrawl, type CrawlEntry } from '~~/scripts/lib/crawl'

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
    expect(find({ sku: ' ko83301 ' })).toEqual({ product: pen, method: 'sku' })
    expect(find({ sku: '855011-00-tw' })).toEqual({ product: tape, method: 'sku' })
    expect(find({ sku: '85501100TW' })).toEqual({ product: tape, method: 'sku' })
  })

  it('matches the SKU at the end of the URL when the names agree', () => {
    const url = 'https://example.com/p/banda-adeziva-19mm-855011-00-tw.html'
    expect(find({ name: 'BANDA ADEZIVA 19 MM SCOTCH', url })).toEqual({
      product: tape,
      method: 'url'
    })
  })

  it('is unclear when a short SKU ends another product’s URL', () => {
    const url = 'https://example.com/p/toner-negru-imprimanta-r30.html'
    const unclear = { couldBe: [ruler], reason: 'its URL fits, but the names differ' }
    expect(find({ name: 'Toner negru imprimanta', url })).toEqual(unclear)
    expect(find({ url })).toEqual(unclear)
  })

  it('prefers the SKU over the URL', () => {
    const url = 'https://example.com/p/banda-855011-00-tw.html'
    expect(find({ name: pen.name, sku: 'KO83301', url })).toEqual({ product: pen, method: 'sku' })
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
    expect(findBoth({ sku: 'AB-12' })).toEqual({ product: first, method: 'sku' })
    expect(findBoth({ sku: 'ab12' })).toEqual({ product: second, method: 'sku' })
    // "a/b12" is neither, and its letters and digits fit both.
    const fitsBoth = (method: string) => ({
      couldBe: [first, second],
      reason: `its ${method} fits 2 products`
    })
    expect(findBoth({ sku: 'a/b12' })).toEqual(fitsBoth('sku'))
    expect(findBoth({ url: 'https://example.com/p/caiet-a_b12.html' })).toEqual(fitsBoth('url'))

    const twins = [product(6, { name: 'Agenda' }), product(7, { name: 'AGENDA' })]
    expect(createMatcher(twins)({ name: 'agenda' })).toEqual({
      couldBe: twins,
      reason: 'its name fits 2 products'
    })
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

    expect(plan.invalidPrices.map(({ product: p, value }) => [p.id, value])).toEqual([
      [1, '"0"'],
      [2, 'no price'],
      [3, 'null']
    ])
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

  it('leaves an unclear match as it is, and does not call it missing', () => {
    const products = [...shop(19), product(20, { name: 'Rigla plastic', sku: 'R30' })]
    const crawl = products.slice(0, 19).map((p) => entry(p))
    const url = 'https://example.com/p/toner-negru-r30.html'
    const plan = planCatalogUpdate(products, [...crawl, { name: 'Toner negru', url, price: 900 }])

    expect(plan.unclear.map(({ couldBe }) => couldBe)).toEqual([[products[19]]])
    expect(plan.updates).toEqual([])
    expect(plan.missing).toEqual([])
    expect(plan.unmatched).toEqual([])
  })

  it('leaves a product two equally sure entries disagree on, and lists it', () => {
    const products = shop(10)
    const crawl = products.map((p) => entry(p))
    const other = entry(products[0]!, { price: 150, url: 'https://example.com/p/alta.html' })
    const plan = planCatalogUpdate(products, [...crawl, other])
    expect(plan.conflicts).toEqual([
      { product: products[0], reason: '2 crawled products disagree on the price' }
    ])
    expect(plan.updates).toEqual([])
  })

  it('leaves a product alone when its page was crawled twice with other values', () => {
    // As in the crawl of 29 October: once without its SKU, with another price and status.
    const products = shop(10)
    const withoutSku = entry(products[0]!, {
      sku: undefined,
      url: 'https://example.com/p/caiet-sku-1x.html',
      price: 90,
      stock_status: 'nu este in stoc'
    })
    const withSku = entry(products[0]!, { url: withoutSku.url, price: 110 })
    const rest = products.slice(1).map((p) => entry(p))

    for (const rows of [
      [withoutSku, withSku],
      [withSku, withoutSku]
    ]) {
      const plan = planCatalogUpdate(products, [...rows, ...rest])
      expect(plan.conflicts).toEqual([
        {
          product: products[0],
          reason: '2 crawled products disagree on the price and the availability'
        }
      ])
      expect(plan.updates).toEqual([])
      expect(plan.missing).toEqual([])
    }
  })

  it('uses a product crawled twice with the same values', () => {
    const products = shop(10)
    const changed = entry(products[0]!, { price: 110 })
    const rows = [changed, { ...changed }, ...products.slice(1).map((p) => entry(p))]
    const plan = planCatalogUpdate(products, rows)
    expect(plan.conflicts).toEqual([])
    expect(plan.updates).toEqual([{ product: products[0], changes: { price: 106.7 } }])
  })

  it('neither hides nor exports a product when a SKU fits two', () => {
    const products = [...shop(18), product(19, { sku: 'AB-12' }), product(20, { sku: 'AB12' })]
    const crawl = products.slice(0, 18).map((p) => entry(p))
    const plan = planCatalogUpdate(products, [...crawl, { sku: 'A/B12', price: 500 }])

    expect(coverage(plan)).toBe(0.9)
    expect(plan.unclear.map(({ couldBe }) => couldBe)).toEqual([products.slice(18)])
    expect(plan.missing).toEqual([])
    expect(plan.unmatched).toEqual([])
    expect(plan.updates).toEqual([])
  })

  it('exports a new product once when its page was crawled twice', () => {
    const products = shop(10)
    const url = 'https://example.com/p/produs-nou.html'
    const added = { name: 'Produs nou', url, sku: 'NOU-1' }
    const crawl = [{ name: 'Produs nou', url }, added, ...products.map((p) => entry(p)), {}]
    expect(planCatalogUpdate(products, crawl).unmatched).toEqual([added])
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

  describe('a new SKU', () => {
    /** Matched by the old SKU at the end of the URL. */
    const withNewSku = (of: ShopProduct, sku: string, page = 'p') =>
      entry(of, {
        sku,
        url: `https://example.com/${page}/caiet-sku-${of.id}x.html`,
        price: 110
      })

    it('goes to none of the products that want it, and their prices still change', () => {
      const products = shop(10)
      const rest = products.slice(2).map((p) => entry(p))
      const both = [withNewSku(products[0]!, 'NOU-77'), withNewSku(products[1]!, 'nou-77')]

      for (const rows of [both, [...both].reverse()]) {
        const plan = planCatalogUpdate(products, [...rows, ...rest])
        expect(plan.conflicts).toHaveLength(2)
        expect(plan.conflicts).toEqual(
          expect.arrayContaining([
            {
              product: products[0],
              reason: 'SKU NOU-77 is also for product 2: its SKU stays'
            },
            {
              product: products[1],
              reason: 'SKU nou-77 is also for product 1: its SKU stays'
            }
          ])
        )
        expect(plan.updates.map(({ changes }) => changes)).toEqual([
          { price: 106.7 },
          { price: 106.7 }
        ])
        expect(plan.stats.skuChanges).toBe(0)
      }
    })

    it('is not saved when the crawl gives one product two', () => {
      const products = shop(10)
      const rest = products.slice(1).map((p) => entry(p))
      const both = ['NOU-1', 'NOU-2'].map((sku) => withNewSku(products[0]!, sku, sku))

      for (const rows of [both, [...both].reverse()]) {
        const plan = planCatalogUpdate(products, [...rows, ...rest])
        expect(plan.conflicts).toEqual([
          { product: products[0], reason: 'different SKUs (NOU-1, NOU-2): its SKU stays' }
        ])
        expect(plan.updates).toEqual([{ product: products[0], changes: { price: 106.7 } }])
      }
    })
  })

  it('gives the same result whatever the order of the crawl', () => {
    const products = [
      ...shop(40),
      product(41, { sku: 'AB-12' }),
      product(42, { sku: 'AB12' }),
      product(43, { name: 'Rigla plastic', sku: 'R30' }),
      product(44, { name: 'Agenda 2027', sku: null })
    ]
    const page = (n: number, sku: string) => `https://example.com/${sku}/caiet-sku-${n}x.html`
    const crawl: CrawlEntry[] = [
      ...products.slice(0, 40).map((p) => entry(p, { price: 100 + (p.id % 3) })),
      entry(products[0]!, { price: 500, url: 'https://example.com/p/alta.html' }),
      entry(products[1]!, { sku: undefined, price: 1, url: page(2, 'x') }),
      { ...entry(products[2]!), sku: undefined, stock_status: 'nu este in stoc' },
      entry(products[3]!, { sku: 'NOU-7', url: page(4, 'a') }),
      entry(products[4]!, { sku: 'NOU-7', url: page(5, 'b') }),
      { sku: 'A/B12', price: 9 },
      { name: 'Toner negru', url: 'https://example.com/p/toner-r30.html', price: 900 },
      { name: 'agenda 2027', price: '', stock_status: 'la comanda' },
      { name: 'agenda 2027', price: null, stock_status: 'in curand' },
      { name: 'Produs nou', sku: 'NOU-1', url: 'https://example.com/p/nou.html' },
      { name: 'Produs nou', url: 'https://example.com/p/nou.html' }
    ]
    const sorted = (values: readonly unknown[]) => values.map((v) => JSON.stringify(v)).sort()
    const resultOf = (rows: CrawlEntry[]) => {
      const { stats, ...lists } = planCatalogUpdate(products, rows)
      return { stats, ...Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, sorted(v)])) }
    }

    const expected = resultOf(crawl)
    expect(expected.stats.priceChanges).toBeGreaterThan(0)
    expect(planCatalogUpdate(products, crawl).conflicts.length).toBeGreaterThan(0)

    // The same 200 orders on every run.
    let seed = 1
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    for (let run = 0; run < 200; run++) {
      const rows = [...crawl]
      for (let i = rows.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[rows[i], rows[j]] = [rows[j]!, rows[i]!]
      }
      expect(resultOf(rows)).toEqual(expected)
    }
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

  describe('for prices that change by exactly a limit, or a ban more', () => {
    /** All 100 products cost 97,00, and the first `count` of them now cost `crawled`. */
    const planWith = (crawled: number, count: number) => {
      const products = shop(100)
      return planCatalogUpdate(
        products,
        products.map((p, i) => entry(p, i < count ? { price: crawled } : {}))
      )
    }

    it('accepts a median of exactly 2%, up or down', () => {
      // 97.00 -> 98.94 and 95.06
      for (const crawled of [102, 98]) {
        const plan = planWith(crawled, 100)
        expect(Math.abs(plan.stats.medianPriceChange)).toBe(0.02)
        expect(reasonsToStop(plan)).toEqual([])
      }
      expect(reasonsToStop(planWith(102.01, 100))).toHaveLength(1)
      expect(reasonsToStop(planWith(97.99, 100))).toHaveLength(1)
    })

    it('does not count a change of exactly 30% as a big one', () => {
      // 97.00 -> 126.10 and 67.90
      expect(planWith(130, 2).stats.bigPriceChanges).toBe(0)
      expect(planWith(70, 2).stats.bigPriceChanges).toBe(0)
      expect(planWith(130.01, 2).stats.bigPriceChanges).toBe(2)
      expect(planWith(69.99, 2).stats.bigPriceChanges).toBe(2)
    })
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
  /** Whole bani, as the spiders save prices. */
  const crawled = (p: ShopProduct, times = 1) => fromBani(Math.round((p.id + 5) * 100 * times))
  const products = shop(1000).map((p) => ({ ...p, price: shopPriceFromCrawl(crawled(p))! }))
  const crawlOf = (change: (p: ShopProduct) => Partial<CrawlEntry>) =>
    products.map((p) => entry(p, { price: crawled(p), ...change(p) }))
  const reasons = (crawl: CrawlEntry[]) => reasonsToStop(planCatalogUpdate(products, crawl))

  it('passes a normal crawl', () => {
    expect(reasons(crawlOf(() => ({})))).toEqual([])
  })

  it('stops when every price moves by 3%, as without the 0.97 rule', () => {
    const crawl = crawlOf((p) => ({ price: crawled(p, 1 / 0.97) }))
    expect(reasons(crawl)).toEqual([expect.stringContaining('the middle price change is 3.1%')])
  })

  it('stops when every price is halved', () => {
    expect(reasons(crawlOf((p) => ({ price: crawled(p, 0.5) })))).toHaveLength(2)
  })

  it('stops when 2% of the prices are ten times higher', () => {
    const crawl = crawlOf((p) => (p.id % 50 === 0 ? { price: crawled(p, 10) } : {}))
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
