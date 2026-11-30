import { describe, it, expect } from 'vitest'
import { parseRouteId } from '~~/server/utils/routeId'

describe('parseRouteId', () => {
  it('reads a whole number above 0', () => {
    expect(parseRouteId('1')).toBe(1)
    expect(parseRouteId('10581')).toBe(10581)
  })

  it.each([
    undefined,
    '',
    '0',
    '-5',
    '1.5',
    'abc',
    '12abc',
    '1e3',
    '0x10',
    ' 5',
    'NaN',
    'Infinity'
  ])('refuses %j', (value) => {
    expect(parseRouteId(value)).toBeUndefined()
  })

  it('refuses a number too large to be exact', () => {
    expect(parseRouteId('9007199254740993')).toBeUndefined()
  })
})
