import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { buildSyncStatements } from '~~/scripts/lib/syncSql'
import { createTestDb, type TestDb } from '../server/testDb'

const createdAt = new Date('2026-01-22T00:00:00Z')

let local: TestDb
let production: TestDb

const base = (id: number, slug = `produs-${id}`) => ({
  id,
  slug,
  name: `Produs ${id}`,
  sku: `SKU-${id}`,
  price: 10,
  stock: 1,
  categoryId: 1,
  createdAt
})

/** Applies the file as D1 does: everything in one transaction. */
const applySync = async () => {
  const { statements } = await buildSyncStatements(local.$client)
  await production.$client.batch(statements, 'write')
}
const productionProducts = () => production.query.products.findMany({ orderBy: (p) => p.id })
const productionProduct = (id: number) =>
  production.query.products.findFirst({ where: eq(schema.products.id, id) })

beforeEach(async () => {
  local = await createTestDb()
  production = await createTestDb()
  for (const db of [local, production]) {
    await db.insert(schema.categories).values({ id: 1, name: 'Hartie', slug: 'hartie' })
    await db.insert(schema.products).values([base(1), base(2)])
  }
})

describe('buildSyncStatements', () => {
  it('updates price, stock and SKU, adds new products, and leaves the rest alone', async () => {
    await local
      .update(schema.products)
      .set({ price: 9.7, stock: 0, sku: 'SKU-NOU', name: 'Alt nume', description: 'Alta' })
      .where(eq(schema.products.id, 1))
    await local.insert(schema.products).values(base(3))
    await applySync()

    expect(await productionProduct(1)).toMatchObject({
      price: 9.7,
      stock: 0,
      sku: 'SKU-NOU',
      name: 'Produs 1',
      description: null
    })
    expect(await productionProduct(2)).toMatchObject({ price: 10, stock: 1 })
    expect(await productionProduct(3)).toMatchObject({ slug: 'produs-3', price: 10 })
  })

  it('gives the same result when applied twice', async () => {
    await local.update(schema.products).set({ price: 9.7 })
    await local.insert(schema.products).values(base(3))
    await applySync()
    const once = await productionProducts()
    await applySync()
    expect(await productionProducts()).toEqual(once)
  })

  it('replaces admin edits, as the owner chose', async () => {
    await production
      .update(schema.products)
      .set({ price: 1, stock: 0 })
      .where(eq(schema.products.id, 1))
    await applySync()
    expect(await productionProduct(1)).toMatchObject({ price: 10, stock: 1 })
  })

  it('keeps quotes, line breaks and semicolons in texts', async () => {
    const texts = {
      name: `Hartie "A4" 80g; d'Artagnan`,
      description: `Linia 1\nLinia 2; '); DROP TABLE products; --`
    }
    await local.insert(schema.products).values({ ...base(3), ...texts })
    await applySync()
    expect(await productionProduct(3)).toMatchObject(texts)
    expect(await productionProducts()).toHaveLength(3)
  })

  it('points images to the CDN, and only fills them in when production has none', async () => {
    await local.update(schema.products).set({ images: ['/uploads/products/a.jpg'] })
    const kept = ['https://cdn.timbirotica.ro/uploads/products/vechi.jpg']
    await production.update(schema.products).set({ images: kept }).where(eq(schema.products.id, 1))
    await applySync()

    expect((await productionProduct(1))?.images).toEqual(kept)
    expect((await productionProduct(2))?.images).toEqual([
      'https://cdn.timbirotica.ro/uploads/products/a.jpg'
    ])
  })

  it('never touches users, carts or orders', async () => {
    await local
      .insert(schema.users)
      .values({ id: 1, firstName: 'Local', email: 'local@example.com', password: 'x', createdAt })
    await production
      .insert(schema.users)
      .values({ id: 1, firstName: 'Ana', email: 'ana@example.com', password: 'y', createdAt })
    await production
      .insert(schema.carts)
      .values({ id: 1, userId: 1, createdAt, updatedAt: createdAt })
    await production.insert(schema.cartItems).values({ cartId: 1, productId: 2, quantity: 3 })
    await production
      .insert(schema.orders)
      .values({ id: 1, userId: 1, orderNumber: 'TEST0001', total: 10, createdAt })
    const others = async () => [
      await production.select().from(schema.users),
      await production.select().from(schema.carts),
      await production.select().from(schema.cartItems),
      await production.select().from(schema.orders)
    ]

    const before = await others()
    await applySync()
    expect(await others()).toEqual(before)
    const { statements } = await buildSyncStatements(local.$client)
    expect(statements.join('\n')).not.toMatch(/INSERT INTO "(users|carts|orders|favorites)/)
  })

  describe('a local database whose ids do not match production', () => {
    const expectRefused = async (error: string) => {
      const before = await productionProducts()
      await expect(applySync()).rejects.toThrow(error)
      expect(await productionProducts()).toEqual(before)
    }

    it('changes nothing when an id is another product, not even the products before it', async () => {
      await local.update(schema.products).set({ price: 5 })
      await local
        .update(schema.products)
        .set({ slug: 'alt-produs' })
        .where(eq(schema.products.id, 2))
      await expectRefused('NOT NULL constraint failed: products.price')
    })

    it('changes nothing when a new product gets an id that is taken', async () => {
      await production.insert(schema.products).values(base(3))
      await local.insert(schema.products).values(base(3, 'produs-nou'))
      await expectRefused('NOT NULL constraint failed: products.price')
    })

    it('changes nothing when a slug has another id in production', async () => {
      await production.insert(schema.products).values(base(3))
      await local.insert(schema.products).values(base(4, 'produs-3'))
      await expectRefused('UNIQUE constraint failed: products.slug')
    })

    it("changes nothing when a category's slug has another id in production", async () => {
      await local.update(schema.products).set({ price: 5 })
      await local.insert(schema.categories).values({ id: 2, name: 'Pixuri', slug: 'pixuri' })
      await production.insert(schema.categories).values({ id: 3, name: 'Pixuri', slug: 'pixuri' })
      await expectRefused('UNIQUE constraint failed: categories.slug')
    })
  })

  it.each([0, -1, 9.999])('exports nothing when a price is %d', async (price) => {
    await local.update(schema.products).set({ price }).where(eq(schema.products.id, 2))
    await expect(buildSyncStatements(local.$client)).rejects.toThrow(
      '1 products have an invalid price'
    )
  })

  it('adds the counties and cities only when asked', async () => {
    await local.insert(schema.counties).values({ id: 1, code: 'CJ', name: 'Cluj' })
    expect((await buildSyncStatements(local.$client)).counts).toEqual({
      categories: 1,
      brands: 0,
      products: 2
    })
    const all = await buildSyncStatements(local.$client, { includeLocalities: true })
    expect(all.counts).toMatchObject({ counties: 1, cities: 0 })
  })
})
