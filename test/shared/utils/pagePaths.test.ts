import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { MOVED_PAGES, localizePages, localizePath, movedPageRules } from '~~/shared/utils/pagePaths'

const root = join(import.meta.dirname, '../../..')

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

// A page file's path as Nuxt writes it: c/[slug].vue is /c/:slug(), and an
// index file is its folder's path.
function pagePath(file: string): string {
  const parts = file.replace(/\.vue$/, '').split('/')
  if (parts.at(-1) === 'index') parts.pop()
  return '/' + parts.map((part) => part.replace(/^\[(\w+)\]$/, ':$1()')).join('/')
}

describe('page files', () => {
  it('are the pages in the list, each at its address', () => {
    const files = readdirSync(join(root, 'app/pages'), { recursive: true, encoding: 'utf8' })
    // Redesign mockups (app/pages/mockups/) are uncommitted scratch pages on
    // feat/redesign (.agents/skills/redesign/SECTION.md): never a shop address.
    const pages = files
      .filter((file) => file.endsWith('.vue') && !file.startsWith('mockups/'))
      .map((file) => [pagePath(file), localizePath(pagePath(file))])
    expect(pages.sort()).toEqual([...ADDRESSES].sort())
  })

  it('get their addresses and redirects from nuxt.config.ts', () => {
    const config = readFileSync(join(root, 'nuxt.config.ts'), 'utf8')
    expect(config).toContain("'pages:extend': localizePages")
    expect(config).toContain('routeRules: movedPageRules()')
  })
})

describe('MOVED_PAGES', () => {
  const pages = new Set(ADDRESSES.map(([path]) => path))
  const addresses = new Set(ADDRESSES.map(([, address]) => address))

  it.each(Object.entries(MOVED_PAGES))('moves %s to the page %s', (from, page) => {
    expect(pages).toContain(page)
    // An old address that some page has now would hide that page.
    expect(addresses).not.toContain(from)
  })

  it('answers each old address with a 301 that browsers forget after an hour', () => {
    expect(movedPageRules()['/user/reset-password']).toEqual({
      redirect: { to: '/cont/resetare-parola', statusCode: 301 },
      headers: { 'cache-control': 'max-age=3600' }
    })
    expect(Object.keys(movedPageRules())).toEqual(Object.keys(MOVED_PAGES))
    for (const rule of Object.values(movedPageRules())) {
      expect(rule.headers).toEqual({ 'cache-control': 'max-age=3600' })
    }
  })
})
