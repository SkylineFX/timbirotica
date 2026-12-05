import { describe, it, expect } from 'vitest'
import { localizePages, localizePath } from '~~/shared/utils/pagePaths'

// Every page file's path (as Nuxt writes it) and the address it must have.
// The catalog, brand and information pages are indexed by search engines:
// their addresses must never change. The others are kept out of search
// results (robots.txt), and nuxt.config.ts redirects their old addresses.
const ADDRESSES: [string, string][] = [
  ['/', '/'],
  ['/c', '/c'],
  ['/c/:slug()', '/c/:slug()'],
  ['/c/:category()/:slug()', '/c/:category()/:slug()'],
  ['/brands', '/producatori'],
  ['/brands/:slug()', '/producatori/:slug()'],
  ['/featured-products', '/produse-recomandate'],
  ['/search', '/cautare'],
  ['/contact', '/contact'],
  ['/about', '/despre-noi'],
  ['/terms-and-conditions', '/termeni-si-conditii'],
  ['/privacy-policy', '/politica-de-confidentialitate'],
  ['/checkout', '/comanda'],
  ['/order-placed', '/comanda-finalizata'],
  ['/user', '/cont'],
  ['/user/login', '/cont/autentificare'],
  ['/user/register', '/cont/inregistrare'],
  ['/user/forgot-password', '/cont/parola-uitata'],
  ['/user/reset-password', '/cont/resetare-parola'],
  ['/user/verify-email', '/cont/confirmare-email'],
  ['/user/addresses', '/cont/adrese'],
  ['/user/companies', '/cont/companii'],
  ['/user/orders', '/cont/comenzi'],
  ['/admin/orders', '/admin/comenzi'],
  ['/admin/products', '/admin/produse']
]

describe('localizePath', () => {
  it.each(ADDRESSES)('gives %s the address %s', (path, address) => {
    expect(localizePath(path)).toBe(address)
  })

  it('keeps dynamic and catch-all parts, even when named like a listed word', () => {
    expect(localizePath('/brands/:search()')).toBe('/producatori/:search()')
    expect(localizePath('/user/:orders(.*)*')).toBe('/cont/:orders(.*)*')
  })

  it('leaves words that are not listed, Object properties included', () => {
    expect(localizePath('/constructor/toString')).toBe('/constructor/toString')
  })
})

describe('localizePages', () => {
  it('changes every page, nested ones included', () => {
    const pages = [
      { path: '/search' },
      {
        path: '/user',
        children: [{ path: 'orders' }, { path: ':id()', children: [{ path: 'addresses' }] }]
      }
    ]
    localizePages(pages)
    expect(pages).toEqual([
      { path: '/cautare' },
      {
        path: '/cont',
        children: [{ path: 'comenzi' }, { path: ':id()', children: [{ path: 'adrese' }] }]
      }
    ])
  })
})
