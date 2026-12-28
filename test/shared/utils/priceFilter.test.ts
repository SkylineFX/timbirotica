import { describe, it, expect } from 'vitest'
import { cleanPriceQuery, parsePriceText } from '~~/shared/utils/priceFilter'

describe('cleanPriceQuery', () => {
  it('keeps limits whatever the category costs', () => {
    expect(cleanPriceQuery('2', '20')).toEqual({ minPrice: '2', maxPrice: '20' })
    expect(cleanPriceQuery('2.5', undefined)).toEqual({ minPrice: '2.5' })
    expect(cleanPriceQuery(undefined, '0')).toEqual({ maxPrice: '0' })
    expect(cleanPriceQuery('7', '7')).toEqual({ minPrice: '7', maxPrice: '7' })
  })

  it('drops a limit that is not a number from 0 up', () => {
    expect(cleanPriceQuery('abc', '20')).toEqual({ maxPrice: '20' })
    expect(cleanPriceQuery('-1', '20')).toEqual({ maxPrice: '20' })
    expect(cleanPriceQuery('2', 'Infinity')).toEqual({ minPrice: '2' })
    expect(cleanPriceQuery(['1', '2'], '20')).toEqual({ maxPrice: '20' })
    expect(cleanPriceQuery('', null)).toEqual({})
    expect(cleanPriceQuery('   ', '\t')).toEqual({})
  })

  it('drops both when the minimum is above the maximum', () => {
    expect(cleanPriceQuery('50', '10')).toEqual({})
  })
})

describe('parsePriceText', () => {
  it('reads whole and decimal prices, with a comma or a dot', () => {
    expect(parsePriceText('12')).toBe(12)
    expect(parsePriceText('12,5')).toBe(12.5)
    expect(parsePriceText('12.5')).toBe(12.5)
    expect(parsePriceText('12.50')).toBe(12.5)
    expect(parsePriceText('0.125')).toBe(0.125)
    expect(parsePriceText(' 1 200 lei ')).toBe(1200)
  })

  it('reads a dot before groups of three digits as thousands', () => {
    expect(parsePriceText('1.200')).toBe(1200)
    expect(parsePriceText('1.200.000')).toBe(1200000)
    expect(parsePriceText('1.200,50')).toBe(1200.5)
  })

  it('gives NaN for text that is not a price', () => {
    expect(parsePriceText('abc')).toBeNaN()
    expect(parsePriceText('1.2.3')).toBeNaN()
  })
})
