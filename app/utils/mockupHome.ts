// Sample content for the home page mockups (section 8). The slides are the
// shop's own, with real product photos; their texts are for the owner to change.
import { FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS } from '~~/shared/constants/order'

export interface Slide {
  title: string
  text: string
  action: string
  to: string
  photos: { src: string; alt: string }[]
}

export const SLIDES: Slide[] = [
  {
    title: 'Rechizite pentru scoala',
    text: 'Ghiozdane, penare, caiete si tot ce trebuie pe lista.',
    action: 'Vezi produsele scolare',
    to: '/c/produse-scolare',
    photos: [
      {
        src: '/uploads/products/rucsac-elite-wizzard-albastru-walker_28560_1_1776217871.jpg',
        alt: 'Rucsac scolar'
      },
      {
        src: '/uploads/products/penar-echipat-33-piese-3-fermoare-unicorni-pigna_26460_2_1718761863.jpg',
        alt: 'Penar echipat'
      },
      {
        src: '/uploads/products/creioane-colorate-plastic-24-culori-cu-guma-deli_27949_1_1763607064.jpg',
        alt: 'Creioane colorate'
      }
    ]
  },
  {
    title: 'Hartie copiator A4 si A3',
    text: 'Topuri de 500 de coli pentru imprimanta si copiator.',
    action: 'Vezi hartia copiator',
    to: '/c/hartie-copiator-alba',
    photos: [
      {
        src: '/uploads/products/hartie-copiator-a4-navigator-80g-500top_25466_1_1697507470.jpg',
        alt: 'Hartie copiator Navigator'
      },
      {
        src: '/uploads/products/hartie-copiator-a4-80g-500-colitop-primecopy-deli_29080_1_1794451849.jpg',
        alt: 'Hartie copiator Deli'
      },
      {
        src: '/uploads/products/hartie-copiator-a3-business-80g-500top-xerox_13199_1_1763002845.jpg',
        alt: 'Hartie copiator A3 Xerox'
      }
    ]
  },
  {
    title: 'Cumperi pentru firma?',
    text: 'Primesti factura proforma pe email si platesti prin transfer bancar.',
    action: 'Afla cum comanzi',
    to: '/termeni-si-conditii#plata',
    photos: [
      {
        src: '/uploads/products/biblioraft-plastifiat-75cm-visiniu-noki_26962_1_1731639160.jpg',
        alt: 'Biblioraft'
      },
      {
        src: '/uploads/products/capsator-15-coli-nr-10-model-5645-albastru-celest-leitz_23889_0_1661565275.jpg',
        alt: 'Capsator'
      },
      {
        src: '/uploads/products/dosar-plastic-cu-sina-si-gauri-albastru-cobalt-noki_12669_0_1658886881.jpg',
        alt: 'Dosar cu sina'
      }
    ]
  }
]

export const PROMISES = [
  { icon: 'i-lucide-truck', text: `Livrare gratuita de la ${FREE_SHIPPING_THRESHOLD} lei` },
  { icon: 'i-lucide-store', text: 'Ridicare personala din Sector 6' },
  { icon: 'i-lucide-file-text', text: 'Factura proforma si plata prin transfer' },
  { icon: 'i-lucide-rotate-ccw', text: `Retur in ${RETURN_WINDOW_DAYS} zile` },
  { icon: 'i-lucide-phone', text: 'Comenzi la telefon: 0751 022 882 (L-V 9-18)' }
]

export const QUICK_SLUGS = [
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
