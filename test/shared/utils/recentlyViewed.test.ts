import { describe, expect, it } from 'vitest'
import {
  RECENTLY_VIEWED_MAX,
  addRecentlyViewed,
  parseProductIds,
  parseRecentlyViewed
} from '~~/shared/utils/recentlyViewed'

describe('addRecentlyViewed', () => {
  it('puts the product first and drops its older place', () => {
    expect(addRecentlyViewed([3, 2, 1], 2)).toEqual([2, 3, 1])
    expect(addRecentlyViewed([], 7)).toEqual([7])
  })

  it('keeps at most the maximum, dropping the oldest', () => {
    const full = Array.from({ length: RECENTLY_VIEWED_MAX }, (_, i) => i + 1)
    const next = addRecentlyViewed(full, 99)
    expect(next).toHaveLength(RECENTLY_VIEWED_MAX)
    expect(next[0]).toBe(99)
    expect(next).not.toContain(RECENTLY_VIEWED_MAX)
  })

  it('ignores something that is not a product id', () => {
    expect(addRecentlyViewed([1], 0)).toEqual([1])
    expect(addRecentlyViewed([1], 1.5)).toEqual([1])
  })
})

describe('parseRecentlyViewed', () => {
  it('reads the saved list', () => {
    expect(parseRecentlyViewed('[5,3,9]')).toEqual([5, 3, 9])
  })

  it('gives an empty list for a missing or damaged one', () => {
    expect(parseRecentlyViewed(null)).toEqual([])
    expect(parseRecentlyViewed('')).toEqual([])
    expect(parseRecentlyViewed('{not json')).toEqual([])
    expect(parseRecentlyViewed('{"a":1}')).toEqual([])
  })

  it('drops values that are not ids, repeats and the excess', () => {
    expect(parseRecentlyViewed('[1,"2",-3,4.5,null,1,6]')).toEqual([1, 6])
    const long = JSON.stringify(Array.from({ length: 30 }, (_, i) => i + 1))
    expect(parseRecentlyViewed(long)).toHaveLength(RECENTLY_VIEWED_MAX)
  })
})

describe('parseProductIds', () => {
  it('reads a comma-separated list, in its order', () => {
    expect(parseProductIds('12,5, 7')).toEqual([12, 5, 7])
  })

  it('drops what is not a whole positive number, and repeats', () => {
    expect(parseProductIds('1,abc,0,-2,3.5,1e3,0x10,,4,4')).toEqual([1, 4])
    expect(parseProductIds('99999999999999999999')).toEqual([])
  })

  it('keeps at most the maximum', () => {
    const many = Array.from({ length: 50 }, (_, i) => i + 1).join(',')
    expect(parseProductIds(many)).toHaveLength(RECENTLY_VIEWED_MAX)
  })

  it('gives nothing for a missing value', () => {
    expect(parseProductIds(undefined)).toEqual([])
    expect(parseProductIds('')).toEqual([])
  })
})
