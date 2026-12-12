import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '~~/server/db/schema'
import { addSearchIndex } from '../testDb'
import { openShop, type Browser, type Shop } from './harness'

let shop: Shop
let visitor: Browser

interface ListAnswer {
  products: Array<{ name: string; price: number; stock: number; description?: string }>
  total: number
  page: number
  limit: number
  facets: {
    price: { min: number; max: number } | null
    brands: Array<{ slug: string; count: number }> | null
    subcategories: Array<{ slug: string; count: number }> | null
  }
}
const list = (query: string) => visitor.get<ListAnswer>(`/api/products?${query}`)
const names = async (query: string) => (await list(query)).body.products.map((p) => p.name)

// A writing category with two subcategories, a paper category, two brands.
beforeEach(async () => {
  shop = await openShop()
  visitor = shop.browser()
  const { db } = shop
  await db.insert(schema.categories).values([
    { id: 1, name: 'Instrumente de scris', slug: 'instrumente-de-scris' },
    { id: 2, name: 'Pixuri', slug: 'pixuri', parentId: 1 },
    { id: 3, name: 'Creioane', slug: 'creioane', parentId: 1 },
    { id: 4, name: 'Hartie', slug: 'hartie' }
  ])
  await db.insert(schema.brands).values([
    { id: 1, name: 'Schneider', slug: 'schneider' },
    { id: 2, name: 'Faber-Castell', slug: 'faber-castell' }
  ])
  const product = (
    id: number,
    name: string,
    categoryId: number,
    brandId: number,
    price: number,
    stock = 5
  ) => ({
    id,
    name,
    slug: `p-${id}`,
    sku: `SKU${id}`,
    categoryId,
    brandId,
    price,
    stock,
    description: 'Text lung',
    createdAt: new Date(Date.UTC(2026, 0, id))
  })
  await db
    .insert(schema.products)
    .values([
      product(1, 'Pix albastru Schneider', 2, 1, 3),
      product(2, 'Pix rosu Schneider', 2, 1, 4, 0),
      product(3, 'Creion HB Faber', 3, 2, 2),
      product(4, 'Creion 2B Faber', 3, 2, 2.5),
      product(5, 'Hartie A4 pix', 4, 1, 25)
    ])
  await addSearchIndex(db)
})

// Background work (emails) finishes inside its own test.
afterEach(() => shop.settle())

describe('GET /api/products', () => {
  it('lists a category with its subcategories, newest first, with its facets', async () => {
    const { status, body } = await list('category=instrumente-de-scris')
    expect(status).toBe(200)
    expect(body.products.map((p) => p.name)).toEqual([
      'Creion 2B Faber',
      'Creion HB Faber',
      'Pix rosu Schneider',
      'Pix albastru Schneider'
    ])
    expect(body.total).toBe(4)
    expect(body.facets.price).toEqual({ min: 2, max: 4 })
    expect(body.facets.brands).toEqual([
      expect.objectContaining({ slug: 'faber-castell', count: 2 }),
      expect.objectContaining({ slug: 'schneider', count: 2 })
    ])
    expect(body.facets.subcategories?.map((s) => [s.slug, s.count])).toEqual([
      ['creioane', 2],
      ['pixuri', 2]
    ])
    // The long description isn't sent with a listing.
    expect(body.products[0]).not.toHaveProperty('description')
  })

  it('answers an unknown category or brand with no products, not an error', async () => {
    for (const query of [
      'category=nu-exista',
      'brand=nu-exista',
      'sub=nu-exista',
      'b=nu-exista',
      'category=hartie&sub=pixuri'
    ]) {
      const { status, body } = await list(query)
      expect([status, body.total, body.products.length], query).toEqual([200, 0, 0])
    }
  })

  it('filters by subcategory, brand, price and availability', async () => {
    expect(await names('category=instrumente-de-scris&sub=pixuri')).toEqual([
      'Pix rosu Schneider',
      'Pix albastru Schneider'
    ])
    expect(await names('b=faber-castell')).toEqual(['Creion 2B Faber', 'Creion HB Faber'])
    expect(await names('brand=schneider&available=1')).toEqual([
      'Hartie A4 pix',
      'Pix albastru Schneider'
    ])
    expect(await names('minPrice=2.5&maxPrice=4')).toEqual([
      'Creion 2B Faber',
      'Pix rosu Schneider',
      'Pix albastru Schneider'
    ])
  })

  it('sorts by price and by name', async () => {
    expect(await names('category=pixuri&sort=price-desc')).toEqual([
      'Pix rosu Schneider',
      'Pix albastru Schneider'
    ])
    expect(await names('category=creioane&sort=price-asc')).toEqual([
      'Creion HB Faber',
      'Creion 2B Faber'
    ])
    expect(await names('category=creioane&sort=name-asc')).toEqual([
      'Creion 2B Faber',
      'Creion HB Faber'
    ])
  })

  it('searches, best matches first, and ignores a search too short or with nothing to search for', async () => {
    expect((await names('q=pix')).sort()).toEqual([
      'Hartie A4 pix',
      'Pix albastru Schneider',
      'Pix rosu Schneider'
    ])
    expect(await names('q=creion 2b')).toEqual(['Creion 2B Faber'])
    expect((await list('q=p')).body.total).toBe(0)
    expect((await list(`q=${encodeURIComponent('"* -')}`)).body.total).toBe(0)
  })

  it('pages the results, and survives damaged page and limit values', async () => {
    const first = await list('limit=2&page=1')
    const second = await list('limit=2&page=2')
    expect([first.body.products.length, second.body.products.length, first.body.total]).toEqual([
      2, 2, 5
    ])
    expect(first.body.products.map((p) => p.name)).not.toEqual(
      second.body.products.map((p) => p.name)
    )
    for (const query of [
      'page=abc',
      'limit=1e20',
      'page=-3',
      'page=1&page=2',
      'minPrice=Infinity'
    ]) {
      expect((await list(query)).status, query).toBe(200)
    }
  })

  it('runs one query with facets=0, instead of the facet queries', async () => {
    const execute = vi.spyOn(shop.db.$client, 'execute')
    await list('category=pixuri')
    const withFacets = execute.mock.calls.length
    execute.mockClear()
    await list('category=pixuri&facets=0')
    expect(withFacets).toBeGreaterThan(5)
    // The category and its subcategories are looked up first, then the one listing query.
    expect(execute.mock.calls.length).toBeLessThanOrEqual(3)
  })

  it('looks products up by id for recently viewed, ignoring ids that are not valid', async () => {
    expect((await names('ids=3,1,999&facets=0')).sort()).toEqual([
      'Creion HB Faber',
      'Pix albastru Schneider'
    ])
    expect(await names('ids=abc,-1')).toEqual([])
    expect(await names('ids=')).toEqual([])
    // Out of stock products still come back: the row shows them as unavailable.
    expect(await names('ids=2')).toEqual(['Pix rosu Schneider'])
  })

  it('stays within D1 limits with every filter at its maximum', async () => {
    const many = (prefix: string) =>
      Array.from({ length: 20 }, (_, i) => ({
        id: 100 + i,
        name: `${prefix} ${i}`,
        slug: `${prefix}-${i}`
      }))
    await shop.db.insert(schema.categories).values(many('sub').map((c) => ({ ...c, parentId: 1 })))
    await shop.db.insert(schema.brands).values(many('marca'))
    const sub = many('sub')
      .map((c) => c.slug)
      .join(',')
    const b = many('marca')
      .map((c) => c.slug)
      .join(',')
    const search = encodeURIComponent('pix albastru rosu creion hartie a4 hb 2b faber schneider')
    const ids = Array.from({ length: 50 }, (_, i) => i + 1).join(',')
    const answer = await list(
      `category=instrumente-de-scris&sub=${sub}&b=${b}&q=${search}&minPrice=1&maxPrice=100&available=1&sort=price-asc&ids=${ids}`
    )
    expect(answer.status, JSON.stringify(answer.body)).toBe(200)
    expect(shop.serverErrors).toEqual([])
  })
})

describe('GET /api/products/:slug', () => {
  it('gives the product with its brand, category and description, or 404', async () => {
    const found = await visitor.get('/api/products/p-1')
    expect(found.body).toMatchObject({
      name: 'Pix albastru Schneider',
      description: 'Text lung',
      brand: { slug: 'schneider' },
      category: { slug: 'pixuri' }
    })
    const missing = await visitor.get('/api/products/nu-exista')
    expect([missing.status, missing.body.message]).toEqual([404, 'Produsul nu a fost gasit.'])
  })
})
