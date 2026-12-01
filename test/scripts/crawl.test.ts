import { describe, it, expect } from 'vitest'
import { SHOP_PRICE_PERCENT, shopPriceFromCrawl, stockFromStatus } from '~~/scripts/lib/crawl'

describe('shopPriceFromCrawl', () => {
  it('takes 3% off and rounds to the ban, as every price in the shop today', () => {
    expect(SHOP_PRICE_PERCENT).toBe(97)
    expect(shopPriceFromCrawl(73.87)).toBe(71.65)
    expect(shopPriceFromCrawl(35)).toBe(33.95)
    expect(shopPriceFromCrawl(28.66)).toBe(27.8)
    expect(shopPriceFromCrawl(41.16)).toBe(39.93)
  })

  it('rounds half a ban up', () => {
    // 0.50 x 0.97 = 0.485
    expect(shopPriceFromCrawl(0.5)).toBe(0.49)
  })

  it('reads numbers and texts alike, spaces around them included', () => {
    expect(shopPriceFromCrawl('73.87')).toBe(71.65)
    expect(shopPriceFromCrawl(' 35 ')).toBe(33.95)
    expect(shopPriceFromCrawl('28.7')).toBe(shopPriceFromCrawl(28.7))
  })

  it('cleans a floating-point tail', () => {
    expect(shopPriceFromCrawl(58.76000000000001)).toBe(shopPriceFromCrawl(58.76))
  })

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['an empty text', ''],
    ['spaces', '   '],
    ['zero', 0],
    ['zero as text', '0'],
    ['zero with decimals', '0.00'],
    ['a negative number', -5],
    ['a negative text', '-5'],
    ['a price that rounds to 0', 0.004],
    ['a number with parts of a ban', 1.495],
    ['a number with three decimals, perhaps thousands', 1.234],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['a huge number', 1e300],
    ['an exponent', '1e3'],
    ['a decimal comma', '12,50'],
    ['thousands with a point and a comma', '1.234,56'],
    ['three decimals, perhaps thousands', '1.234'],
    ['a currency', '12.50 lei'],
    ['true', true],
    ['a list', [12.5]]
  ])('refuses %s', (_, value) => {
    expect(shopPriceFromCrawl(value)).toBeNull()
  })
})

describe('stockFromStatus', () => {
  it('knows the four statuses, whatever the case and spaces', () => {
    expect(stockFromStatus('in stoc')).toBe(1)
    expect(stockFromStatus(' Stoc Limitat ')).toBe(1)
    expect(stockFromStatus('NU ESTE IN STOC')).toBe(0)
    expect(stockFromStatus('produs momentan indisponibil')).toBe(0)
  })

  it('gives null for anything else', () => {
    expect(stockFromStatus('la comanda')).toBeNull()
    expect(stockFromStatus('')).toBeNull()
    expect(stockFromStatus('constructor')).toBeNull()
  })
})
