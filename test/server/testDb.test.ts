import { describe, it, expect } from 'vitest'
import { like, inArray, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { assertFitsD1, createTestDb } from './testDb'

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('assertFitsD1', () => {
  it('accepts 100 parameters and refuses 101', () => {
    expect(() => assertFitsD1('select 1', ids(100))).not.toThrow()
    expect(() => assertFitsD1('select 1', ids(101))).toThrow('D1 limit: 101 bound parameters')
  })

  it('measures LIKE and GLOB patterns in bytes, not characters', () => {
    const query = 'select * from t where a = ? and b like ?'
    expect(() => assertFitsD1(query, ['x'.repeat(500), 'a'.repeat(50)])).not.toThrow()
    expect(() => assertFitsD1(query, ['x', 'a'.repeat(51)])).toThrow('pattern of 51 bytes')
    // 26 letters, 2 bytes each.
    expect(() => assertFitsD1(query, ['x', 'ș'.repeat(26)])).toThrow('pattern of 52 bytes')
    expect(() => assertFitsD1('select ? GLOB ?', ['x', 'a'.repeat(51)])).toThrow('51 bytes')
  })

  it('checks patterns written in the statement, counting a doubled apostrophe once', () => {
    expect(() => assertFitsD1(`select 'x' like '${'a'.repeat(51)}'`)).toThrow('51 bytes')
    expect(() => assertFitsD1(`select 'x' like '${'a'.repeat(49)}'''`)).not.toThrow()
    expect(() => assertFitsD1(`select 'x' like '${'a'.repeat(50)}'''`)).toThrow('51 bytes')
  })

  it('follows numbered placeholders', () => {
    const long = 'a'.repeat(51)
    expect(() => assertFitsD1('select ?2 like ?1', [long, 'short'])).toThrow('51 bytes')
    expect(() => assertFitsD1('select ?2 like ?1', ['short', long])).not.toThrow()
    expect(() => assertFitsD1('select ?1, ?1 where a like ?', ['short', long])).toThrow('51 bytes')
  })

  it('does not count a question mark inside quotes as a parameter', () => {
    const query = `select '?' as "why?" where 'it''s ?' = ? and b like ?`
    expect(() => assertFitsD1(query, ['a'.repeat(60), 'short'])).not.toThrow()
    expect(() => assertFitsD1(query, ['short', 'a'.repeat(60)])).toThrow('60 bytes')
  })
})

describe('the test database', () => {
  const tooManyIds = inArray(schema.products.id, ids(101))

  it('refuses a statement D1 would refuse, however it is run', async () => {
    const db = await createTestDb()
    const select = () => db.select().from(schema.products).where(tooManyIds)
    const limit = {
      cause: expect.objectContaining({ message: expect.stringContaining('D1 limit') })
    }

    await expect(select()).rejects.toMatchObject(limit)
    await expect(db.query.products.findMany({ where: tooManyIds })).rejects.toMatchObject(limit)
    await expect(
      db
        .select()
        .from(schema.products)
        .where(like(schema.products.name, '%'.repeat(51)))
    ).rejects.toMatchObject(limit)
    // Orders and cart merges run as batches.
    await expect(db.batch([db.select().from(schema.users), select()])).rejects.toThrow('D1 limit')
  })

  it('still runs statements within the limits', async () => {
    const db = await createTestDb()
    const query = db
      .select()
      .from(schema.products)
      .where(inArray(schema.products.id, ids(100)))
    expect(await query).toEqual([])
    expect(await db.batch([query, db.select({ one: sql<number>`1` }).from(schema.users)])).toEqual([
      [],
      []
    ])
  })
})
