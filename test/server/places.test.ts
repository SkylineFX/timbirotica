import { describe, it, expect, beforeEach } from 'vitest'
import * as schema from '~~/server/db/schema'
import { isAcceptedPlace } from '~~/server/utils/places'
import { createTestDb, type TestDb } from './testDb'

let db: TestDb

beforeEach(async () => {
  db = await createTestDb()
  await db.insert(schema.counties).values([
    { id: 1, code: 'CJ', name: 'Cluj' },
    { id: 2, code: 'VL', name: 'Vâlcea' }
  ])
  await db.insert(schema.cities).values([
    { id: 1, countyId: 1, name: 'Cluj-Napoca' },
    { id: 2, countyId: 2, name: 'Popești (Stoenești)' },
    { id: 3, countyId: 2, name: 'Râmnicu Vâlcea' }
  ])
})

describe('isAcceptedPlace', () => {
  it('accepts a city in its county', async () => {
    expect(await isAcceptedPlace(db, { county: 'Cluj', city: 'Cluj-Napoca' })).toBe(true)
    expect(await isAcceptedPlace(db, { county: 'Vâlcea', city: 'Râmnicu Vâlcea' })).toBe(true)
  })

  it('refuses a city of another county, and unknown names', async () => {
    expect(await isAcceptedPlace(db, { county: 'Vâlcea', city: 'Cluj-Napoca' })).toBe(false)
    expect(await isAcceptedPlace(db, { county: 'Cluj', city: 'Nicaieri' })).toBe(false)
    expect(await isAcceptedPlace(db, { county: 'Narnia', city: 'Cluj-Napoca' })).toBe(false)
  })

  describe('with a saved address whose locality was renamed', () => {
    const saved = { county: 'Vâlcea', city: 'Popești' }

    it('accepts the old name while the county and the city stay the same', async () => {
      expect(await isAcceptedPlace(db, { ...saved }, saved)).toBe(true)
    })

    it('refuses the old name for a new address', async () => {
      expect(await isAcceptedPlace(db, { ...saved })).toBe(false)
    })

    it('checks the list once either one changes', async () => {
      expect(await isAcceptedPlace(db, { ...saved, county: 'Cluj' }, saved)).toBe(false)
      expect(await isAcceptedPlace(db, { ...saved, city: 'Nicaieri' }, saved)).toBe(false)
      expect(await isAcceptedPlace(db, { ...saved, city: 'Popești (Stoenești)' }, saved)).toBe(true)
    })
  })
})
