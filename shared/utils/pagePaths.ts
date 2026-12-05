// Page addresses. The files in app/pages are named in English, and the shop's
// addresses are in Romanian. Each English word of a file or folder name is
// listed here with the word its address uses; a word that isn't listed stays
// as it is (`c`, `contact`, `admin`). nuxt.config.ts applies this to every
// page (`pages:extend`), so app code links by route name (`{ name: 'user-login' }`)
// and server code writes an address with localizePath.
//
// Never change the address of a page that search engines index (the catalog,
// the brand pages, the information pages): it would drop out of the results.
// test/shared/utils/pagePaths.test.ts lists every address.
export const PATH_SEGMENTS: Readonly<Record<string, string>> = {
  about: 'despre-noi',
  addresses: 'adrese',
  brands: 'producatori',
  checkout: 'comanda',
  companies: 'companii',
  'featured-products': 'produse-recomandate',
  'forgot-password': 'parola-uitata',
  login: 'autentificare',
  'order-placed': 'comanda-finalizata',
  orders: 'comenzi',
  'privacy-policy': 'politica-de-confidentialitate',
  products: 'produse',
  register: 'inregistrare',
  'reset-password': 'resetare-parola',
  search: 'cautare',
  'terms-and-conditions': 'termeni-si-conditii',
  user: 'cont',
  'verify-email': 'confirmare-email'
}

// A Map, so a part named like an Object property ('constructor') isn't found.
const SEGMENTS = new Map(Object.entries(PATH_SEGMENTS))

/**
 * The address of a page path written in English: '/user/login' becomes
 * '/cont/autentificare'. A dynamic part (':slug()') never matches a word.
 *
 * Only pass a path as it is written in code. Never pass one with a slug in it:
 * a slug that happens to be a listed word would be translated too.
 */
export function localizePath(path: string): string {
  return path
    .split('/')
    .map((segment) => SEGMENTS.get(segment) ?? segment)
    .join('/')
}

interface PageRoute {
  path: string
  children?: PageRoute[]
}

/** Gives every page, nested ones included, its Romanian address (the `pages:extend` hook). */
export function localizePages(pages: PageRoute[]): void {
  for (const page of pages) {
    page.path = localizePath(page.path)
    if (page.children) localizePages(page.children)
  }
}
