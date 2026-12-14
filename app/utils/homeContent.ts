// Content for the home page sections (banners, featured slides, shop promises,
// and quick-access category slugs). Edit slide copy and images here.
import type { RouteLocationRaw } from 'vue-router'
import { FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS } from '~~/shared/constants/order'

const CDN = 'https://cdn.timbirotica.ro/uploads'

export interface HomeBanner {
  image: string
  alt: string
  width: number
  height: number
  to: RouteLocationRaw
}

// Top banner carousel: today's 3 banners hosted on cdn.timbirotica.ro, plus 2
// additional supplier visuals (Pilot Romania, Leitz Romania). Move any external
// banner images to cdn.timbirotica.ro before enabling a strict img-src CSP.
export const HOME_BANNERS: HomeBanner[] = [
  {
    image: `${CDN}/banners/bg_banner_faber.webp`,
    alt: 'Produse Faber-Castell',
    width: 1000,
    height: 660,
    to: { name: 'brands-slug', params: { slug: 'faber-castell' } }
  },
  {
    image: `${CDN}/banners/bg_banner_fellowes.webp`,
    alt: 'Produse Fellowes',
    width: 1000,
    height: 660,
    to: { name: 'brands-slug', params: { slug: 'fellowes' } }
  },
  {
    image: `${CDN}/banners/bg_banner_leuchtturm.webp`,
    alt: 'Produse Leuchtturm',
    width: 1200,
    height: 792,
    to: { name: 'brands-slug', params: { slug: 'leuchtturm' } }
  },
  {
    image:
      'https://www.pilotpen.ro/wp-content/uploads/2024/01/frixion_ball_clicker_tattoo_hd_1-1536x1151.jpg.webp',
    alt: 'Instrumente de scris Pilot FriXion',
    width: 1536,
    height: 1151,
    to: { name: 'brands-slug', params: { slug: 'pilot' } }
  },
  {
    image:
      'https://www.leitz.com/siteassets/abc-project/home-page/2024/q4/Large__C70301191CBF0D6ED5FDB034D6C25FD7__workstation-simple-banner-v2-950x720.jpg',
    alt: 'Solutii ergonomice si organizare de birou Leitz',
    width: 950,
    height: 720,
    to: { name: 'brands-slug', params: { slug: 'leitz' } }
  }
]

export interface HomePromoSlide {
  title: string
  text: string
  action: string
  to: RouteLocationRaw
  photos: { src: string; alt: string }[]
}

export const HOME_PROMO_SLIDES: HomePromoSlide[] = [
  {
    title: 'Rechizite pentru scoala',
    text: 'Ghiozdane, penare, caiete si tot ce trebuie pe lista.',
    action: 'Vezi produsele scolare',
    to: { name: 'c-slug', params: { slug: 'produse-scolare' } },
    photos: [
      {
        src: `${CDN}/products/rucsac-elite-wizzard-albastru-walker_28560_1_1776217871.jpg`,
        alt: 'Rucsac scolar'
      },
      {
        src: `${CDN}/products/penar-echipat-33-piese-3-fermoare-unicorni-pigna_26460_2_1718761863.jpg`,
        alt: 'Penar echipat'
      },
      {
        src: `${CDN}/products/creioane-colorate-plastic-24-culori-cu-guma-deli_27949_1_1763607064.jpg`,
        alt: 'Creioane colorate'
      }
    ]
  },
  {
    title: 'Hartie copiator A4 si A3',
    text: 'Topuri de 500 de coli pentru imprimanta si copiator.',
    action: 'Vezi hartia copiator',
    to: { name: 'c-slug', params: { slug: 'hartie-copiator-alba' } },
    photos: [
      {
        src: `${CDN}/products/hartie-copiator-a4-navigator-80g-500top_25466_1_1697507470.jpg`,
        alt: 'Hartie copiator Navigator'
      },
      {
        src: `${CDN}/products/hartie-copiator-a4-80g-500-colitop-primecopy-deli_29080_1_1794451849.jpg`,
        alt: 'Hartie copiator Deli'
      },
      {
        src: `${CDN}/products/hartie-copiator-a3-business-80g-500top-xerox_13199_1_1763002845.jpg`,
        alt: 'Hartie copiator A3 Xerox'
      }
    ]
  },
  {
    title: 'Cumperi pentru firma?',
    text: 'Primesti factura proforma pe email si platesti prin transfer bancar.',
    action: 'Afla cum comanzi',
    to: { name: 'terms-and-conditions', hash: '#plata' },
    photos: [
      {
        src: `${CDN}/products/biblioraft-plastifiat-75cm-visiniu-noki_26962_1_1731639160.jpg`,
        alt: 'Biblioraft'
      },
      {
        src: `${CDN}/products/capsator-15-coli-nr-10-model-5645-albastru-celest-leitz_23889_0_1661565275.jpg`,
        alt: 'Capsator'
      },
      {
        src: `${CDN}/products/dosar-plastic-cu-sina-si-gauri-albastru-cobalt-noki_12669_0_1658886881.jpg`,
        alt: 'Dosar cu sina'
      }
    ]
  }
]

export const HOME_PROMISES = [
  { icon: 'i-lucide-truck', text: `Livrare gratuita de la ${FREE_SHIPPING_THRESHOLD}\u00a0lei` },
  { icon: 'i-lucide-store', text: 'Ridicare personala din Sector 6' },
  { icon: 'i-lucide-file-text', text: 'Factura proforma si plata prin transfer' },
  { icon: 'i-lucide-rotate-ccw', text: `Retur in ${RETURN_WINDOW_DAYS}\u00a0zile` }
]

export const HOME_QUICK_SLUGS = [
  'hartie-copiator-alba',
  'pixuri',
  'markere',
  'bibliorafturi',
  'caiete-birou',
  'dosare',
  'consumabile-originale',
  'capsatoare',
  'plicuri',
  'ghiozdane-si-genti-scolare'
]
