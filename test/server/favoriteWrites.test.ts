import { describe, it, expect, beforeEach } from 'vitest'
import * as schema from '~~/server/db/schema'
import { saveFavorite } from '~~/server/utils/favoriteWrites'
import { createTestDb, seedUserCartAndProducts, TEST_USER_ID, type TestDb } from './testDb'

let db: TestDb

const save = (productId: number, userId = TEST_USER_ID) => saveFavorite(db, { userId, productId })
const rows = () => db.select().from(schema.favorites).orderBy(schema.favorites.id)

beforeEach(async () => {
  db = await createTestDb()
  await seedUserCartAndProducts(db, 3)
})

describe('saveFavorite', () => {
  it('saves a product and returns its row id', async () => {
    const id = await save(2)
    expect(await rows()).toMatchObject([{ id, userId: TEST_USER_ID, productId: 2 }])
  })

  it('returns the same id for a product already saved, and keeps its date', async () => {
    const savedAt = new Date('2026-01-02T03:04:05Z')
    await db
      .insert(schema.favorites)
      .values({ id: 40, userId: TEST_USER_ID, productId: 2, createdAt: savedAt })
    const other = await save(3)

    expect(await save(2)).toBe(40)

    expect(await rows()).toMatchObject([
      { id: 40, productId: 2, createdAt: savedAt },
      { id: other, productId: 3 }
    ])
  })

  it('saves a product once when two requests come together', async () => {
    const [first, second] = await Promise.all([save(1), save(1)])
    expect(first).toBe(second)
    expect(await rows()).toHaveLength(1)
  })

  it('lets two users save the same product', async () => {
    await db.insert(schema.users).values({
      id: 2,
      firstName: 'Alt',
      email: 'alt@example.com',
      password: 'x',
      createdAt: new Date()
    })
    expect(await save(1, 2)).not.toBe(await save(1))
    expect(await rows()).toHaveLength(2)
  })

  it('refuses a product that does not exist', async () => {
    await expect(save(999)).rejects.toThrow()
    expect(await rows()).toEqual([])
  })
})
