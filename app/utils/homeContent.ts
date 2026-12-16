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

// Top banner carousel: 5 brand banners hosted on cdn.timbirotica.ro.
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
    image: `${CDN}/banners/bg_banner_pilot.webp`,
    alt: 'Instrumente de scris Pilot FriXion',
    width: 1536,
    height: 1151,
    to: { name: 'brands-slug', params: { slug: 'pilot' } }
  },
  {
    image: `${CDN}/banners/bg_banner_leitz.webp`,
    alt: 'Solutii ergonomice si organizare de birou Leitz',
    width: 992,
    height: 752,
    to: { name: 'brands-slug', params: { slug: 'leitz' } }
  }
]

export interface HomePromoPhoto {
  src: string
  alt: string
  to: RouteLocationRaw
}

export interface HomePromoSlide {
  title: string
  text: string
  action: string
  to: RouteLocationRaw
  photos: HomePromoPhoto[]
}

const productLink = (category: string, slug: string): RouteLocationRaw => ({
  name: 'c-category-slug',
  params: { category, slug }
})

export const HOME_PROMO_SLIDES: HomePromoSlide[] = [
  {
    title: 'Hartie copiator A4 si A3',
    text: 'Topuri de 500 de coli pentru imprimanta si copiator.',
    action: 'Vezi hartia copiator',
    to: { name: 'c-slug', params: { slug: 'hartie-copiator-alba' } },
    photos: [
      {
        src: `${CDN}/products/hartie-copiator-a4-navigator-80g-500top_25466_1_1697507470.jpg`,
        alt: 'Hartie copiator A4 Navigator 80g',
        to: productLink('hartie-copiator-alba', 'hartie-copiator-a4-navigator-80g-500top')
      },
      {
        src: `${CDN}/products/hartie-copiator-a4-80g-500-colitop-primecopy-deli_29080_1_1794451849.jpg`,
        alt: 'Hartie copiator A4 Deli PrimeCopy 80g',
        to: productLink(
          'hartie-copiator-alba',
          'hartie-copiator-a4-80g-500-coli-top-primecopy-deli'
        )
      },
      {
        src: `${CDN}/products/hartie-copiator-a3-business-80g-500top-xerox_13199_1_1763002845.jpg`,
        alt: 'Hartie copiator A3 Xerox Business 80g',
        to: productLink('hartie-copiator-alba', 'hartie-copiator-a3-business-80g-500top-xerox')
      }
    ]
  },
  {
    title: 'Organizare si arhivare',
    text: 'Bibliorafturi, dosare, separatoare si cutii pentru documente.',
    action: 'Vezi organizare si arhivare',
    to: { name: 'c-slug', params: { slug: 'organizare-si-arhivare' } },
    photos: [
      {
        src: `${CDN}/products/cabinet-3-sertare-gri-antracit-cosy-clickstore-leitz_24721_1_1692755530.jpg`,
        alt: 'Cabinet 3 sertare Leitz Cosy',
        to: productLink('solutii-arhivare', 'cabinet-3-sertare-gri-antracit-cosy-clickstore-leitz')
      },
      {
        src: `${CDN}/products/biblioraft-plastifiat-75cm-visiniu-noki_26962_1_1731639160.jpg`,
        alt: 'Biblioraft plastifiat Noki',
        to: productLink('bibliorafturi', 'biblioraft-plastifiat-75cm-visiniu-noki')
      },
      {
        src: `${CDN}/products/dosar-carton-sina-rosu-wow-leitz_25806_1_1706064690.jpg`,
        alt: 'Dosar carton cu sina Leitz WOW',
        to: productLink('dosare', 'dosar-carton-sina-rosu-wow-leitz')
      }
    ]
  },
  {
    title: 'Articole de birou',
    text: 'Capsatoare, perforatoare, tavi si accesorii de zi cu zi.',
    action: 'Vezi articole de birou',
    to: { name: 'c-slug', params: { slug: 'articole-birou' } },
    photos: [
      {
        src: `${CDN}/products/capsator-15-coli-nr-10-model-5645-albastru-celest-leitz_23889_0_1661565275.jpg`,
        alt: 'Capsator Leitz 15 coli',
        to: productLink('capsatoare', 'capsator-15-coli-nr-10-model-5645-albastru-celest-leitz')
      },
      {
        src: `${CDN}/products/perforator-30-coli-model-5004-galben-chihlimbar-cosy-leitz_23926_0_1661565388.jpg`,
        alt: 'Perforator Leitz Cosy 30 coli',
        to: productLink(
          'perforatoare',
          'perforator-30-coli-model-5004-galben-chihlimbar-cosy-leitz'
        )
      },
      {
        src: `${CDN}/products/suport-documente-plastic-3-compartimente-negru-leitz_25367_1_1696557068.jpg`,
        alt: 'Suport documente Leitz 3 compartimente',
        to: productLink(
          'suporturi-documente',
          'suport-documente-plastic-3-compartimente-negru-leitz'
        )
      }
    ]
  },
  {
    title: 'Arta si grafica',
    text: 'Creioane colorate, acuarele, markere si blocuri pentru desen.',
    action: 'Vezi arta si grafica',
    to: { name: 'c-slug', params: { slug: 'arta-si-grafica' } },
    photos: [
      {
        src: `${CDN}/products/acuarele-12-culori-creative-studio-fabercastell_26546_1_1720662678.jpg`,
        alt: 'Acuarele 12 culori Faber-Castell Creative Studio',
        to: productLink('acuarele', 'acuarele-12-culori-creative-studio-faber-castell')
      },
      {
        src: `${CDN}/products/sketch-book-a4-60-file-160g-portret-dmast-by-pebeo_26884_1_1731639092.jpg`,
        alt: 'Bloc schite A4 Pebeo',
        to: productLink(
          'caieteblocuri-pentru-schite',
          'sketch-book-a4-60-file-160g-portret-dmast-by-pebeo'
        )
      },
      {
        src: `${CDN}/products/creioane-colorate-acuarela-12-culori-tonurile-pielii-derwent-academy_25333_1_1696125132.jpg`,
        alt: 'Creioane colorate acuarela Derwent Academy',
        to: productLink(
          'creioane-colorate-acuarela',
          'creioane-colorate-acuarela-12-culori-tonurile-pielii-derwent-academy'
        )
      }
    ]
  },
  {
    title: 'Instrumente de scris premium',
    text: 'Stilouri, rollere si seturi cadou de la branduri consacrate.',
    action: 'Vezi gama premium',
    to: { name: 'c-slug', params: { slug: 'instrumente-de-scris-premium' } },
    photos: [
      {
        src: `${CDN}/products/stilou-ambition-precious-resin-albastru-f-fabercastell_25198_1_1695693073.jpg`,
        alt: 'Stilou Faber-Castell Ambition',
        to: productLink(
          'stilouri-premium',
          'stilou-ambition-precious-resin-albastru-f-faber-castell'
        )
      },
      {
        src: `${CDN}/products/roller-classic-platinum-graf-von-fabercastel_27389_1_1749779445.jpg`,
        alt: 'Roller Graf von Faber-Castell Classic Platinum',
        to: productLink('rollere-premium', 'roller-classic-platinum-graf-von-faber-castell')
      },
      {
        src: `${CDN}/products/pix-hexo-albastru-mat-fabercastell_23840_1_1661046882.jpg`,
        alt: 'Pix Faber-Castell Hexo',
        to: productLink('pixuri-premium', 'pix-hexo-albastru-mat-faber-castell')
      }
    ]
  },
  {
    title: 'Tehnica de birou',
    text: 'Distrugatoare de documente, laminatoare, ghilotine si calculatoare.',
    action: 'Vezi tehnica de birou',
    to: { name: 'c-slug', params: { slug: 'tehnica-de-birou' } },
    photos: [
      {
        src: `${CDN}/products/distrugator-automat-optimum-90x-p4-cross-cut-90-coli-rexel_22939_1_1729907525.jpg`,
        alt: 'Distrugator automat Rexel Optimum 90X',
        to: productLink(
          'distrugatoare-documente',
          'distrugator-automat-optimum-90x-p4-cross-cut-90-coli-rexel'
        )
      },
      {
        src: `${CDN}/products/ghilotina-cu-parghie-office-precision-a4-15coli-indicator-laser-leitz_27140_1_1739069481.jpg`,
        alt: 'Ghilotina cu parghie Leitz Office Precision A4',
        to: productLink(
          'ghilotine',
          'ghilotina-cu-parghie-office-precision-a4-15coli-indicator-laser-leitz'
        )
      },
      {
        src: `${CDN}/products/calculator-stiintific-12dig-300f-bleu-degrade-deli_27765_1_1756432270.jpg`,
        alt: 'Calculator stiintific Deli',
        to: productLink('calculatoare-birou', 'calculator-stiintific-12dig-300f-bleu-degrade-deli')
      }
    ]
  }
]

export const HOME_PROMISES = [
  { icon: 'i-lucide-truck', text: `Livrare gratuita de la ${FREE_SHIPPING_THRESHOLD}\u00a0lei` },
  { icon: 'i-lucide-store', text: 'Ridicare personala din Sector 6' },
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
