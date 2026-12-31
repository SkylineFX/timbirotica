import { describe, expect, it } from 'vitest'
import { stripDiacritics, stripDiacriticsDeep } from '../../../shared/utils/diacritics'

describe('stripDiacritics', () => {
  it('removes every Romanian diacritic, both cases', () => {
    expect(stripDiacritics('ăâîșțĂÂÎȘȚ şţŞŢ')).toBe('aaistAAIST stST')
  })

  it('leaves other text and placeholders alone', () => {
    expect(stripDiacritics('Mergi la diapozitivul {slide}')).toBe('Mergi la diapozitivul {slide}')
  })
})

describe('stripDiacriticsDeep', () => {
  it('strips the strings of nested objects and keeps the keys', () => {
    expect(
      stripDiacriticsDeep({ modal: { close: 'Închide' }, carousel: { next: 'Următor' } })
    ).toEqual({ modal: { close: 'Inchide' }, carousel: { next: 'Urmator' } })
  })

  it('preserves arrays while stripping nested strings', () => {
    expect(stripDiacriticsDeep(['Închide', 'Următor'])).toEqual(['Inchide', 'Urmator'])
  })

  it('does not change the original', () => {
    const messages = { close: 'Închide' }
    stripDiacriticsDeep(messages)
    expect(messages.close).toBe('Închide')
  })
})
