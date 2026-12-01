import { describe, it, expect } from 'vitest'
import { newProductSlug, RENAMED_PRODUCT_SLUGS } from '~~/shared/constants/productRedirects'

describe('renamed product slugs', () => {
  const renamed = Object.entries(RENAMED_PRODUCT_SLUGS)

  it('drops the year from the 26 planners and changes nothing else', () => {
    expect(renamed).toHaveLength(26)
    for (const [from, to] of renamed) {
      expect(from).toContain('-2026-')
      expect(to).toBe(from.replace('-2026', ''))
    }
  })

  it('gives every product its own new slug, which is never redirected again', () => {
    const targets = renamed.map(([, to]) => to)
    expect(new Set(targets).size).toBe(targets.length)
    for (const to of targets) expect(newProductSlug(to)).toBeUndefined()
  })

  it('finds the new slug only for a renamed product', () => {
    expect(newProductSlug('agenda-a5-zilnica-rosu-2026-office-ego')).toBe(
      'agenda-a5-zilnica-rosu-office-ego'
    )
    expect(newProductSlug('agenda-a5-zilnica-negru-2026-office-ego')).toBeUndefined()
    expect(newProductSlug('constructor')).toBeUndefined()
    expect(newProductSlug('__proto__')).toBeUndefined()
  })
})
