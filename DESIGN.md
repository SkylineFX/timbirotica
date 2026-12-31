---
name: Timbirotica
description: Online shop for office supplies and stationery
colors:
  brand-orange: '#F06225'
  action-orange: '#C64200'
  action-orange-hover: '#A83A00'
  page: '#F8F8F8'
  surface: '#FFFFFF'
  ink: '#1D1914'
  text: '#45403A'
  text-muted: '#77716B'
  border: '#E5E5E5'
  border-strong: '#D4D4D4'
  raised: '#F2F2F2'
  dark-band: '#1D1914'
  success: '#15803D'
  stock-dot: '#16A34A'
  error: '#B91C1C'
typography:
  page-title:
    fontFamily: "'Source Sans 3', system-ui, sans-serif"
    fontSize: '2.125rem'
    fontWeight: 700
    lineHeight: 1.15
  section-title:
    fontFamily: "'Source Sans 3', system-ui, sans-serif"
    fontSize: '1.5rem'
    fontWeight: 600
    lineHeight: 1.3
  card-title:
    fontFamily: "'Source Sans 3', system-ui, sans-serif"
    fontSize: '1.1875rem'
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "'Source Sans 3', system-ui, sans-serif"
    fontSize: '1.0625rem'
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "'Source Sans 3', system-ui, sans-serif"
    fontSize: '0.9375rem'
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'Source Sans 3', system-ui, sans-serif"
    fontSize: '0.8125rem'
    fontWeight: 400
    lineHeight: 1.35
  code:
    fontFamily: "'Source Code Pro', ui-monospace, monospace"
    fontSize: '0.92em'
rounded:
  base: '4px'
  full: '9999px'
components:
  button-primary:
    backgroundColor: '{colors.action-orange}'
    textColor: '{colors.surface}'
    rounded: '{rounded.base}'
  button-primary-disabled:
    backgroundColor: '{colors.border}'
    textColor: '{colors.text-muted}'
    rounded: '{rounded.base}'
  input:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.base}'
  card:
    backgroundColor: '{colors.surface}'
    rounded: '{rounded.base}'
---

# Design System: Timbirotica

> **Status: all 11 shop sections rebuilt (foundations, header and product card on 11 December 2026; listing, product page and cart panels on 12 December 2026; checkout on 13 December 2026; home page, soft-warm page tone, footer, account and information pages on 14 December 2026).** The tokens below (colour, type, radius, focus, button states) are live in `app/assets/main.css` and `app/app.config.ts`.

## Overview

A calm, practical office-supply shop for companies and individuals alike. A neutral light-grey page (`#F8F8F8`) with white panels, thin borders and no shadows; dense, so many products fit on a screen. Orange is used for one thing, acting or buying, and the shop's promises (phone, personal pickup, free shipping, returns) are shown where people decide.

**Key Characteristics:**

- One accent: orange for the main action and the current place, never decoration.
- One neutral grey scale (`paper`): crisp neutral light surfaces (`paper-50` to `paper-300`) paired with warm dark ink (`paper-400` to `paper-950`).
- One radius, 4 px.
- Flat: borders separate surfaces; only overlays (panels, menus) float.
- One readable font, Source Sans 3, with codes in Source Code Pro.

## Colors

### Primary

- **Action Orange** (`action-orange`, `brand-600`): the main button ("Adauga in cos", "Plaseaza comanda", "Continua"), links, header count bubbles and other orange text. 5.0:1 with white text, 4.8:1 as text on the page. Nuxt UI's `primary` is this shade (`--ui-primary`).
- **Action Orange Hover** (`brand-700`): the main button on hover and press.
- **Brand Orange** (`brand-orange`, `brand-500`): the logo's colour. The logo and active markers (an underline or a dot). Never text or a fill under white text (3.2:1 with white).

The whole scale is `brand-50` to `brand-950` in `main.css`.

### Neutral

The `paper` scale (`paper-50` to `paper-950`) is Nuxt UI's neutral. Tailwind's `gray-*` and `stone-*` classes point at the same values, so older component classes draw in it too.

- **Page** (`page`, `paper-50`): the page background (`bg-page`).
- **Surface** (`surface`): header, cards, panels, fields.
- **Raised** (`paper-100`): hover fills and quiet bands.
- **Border** (`paper-200`) and **Strong Border** (`paper-300`): lines, card edges, field rings.
- **Muted Text** (`paper-500`): meta lines, hints, placeholders. The lightest grey allowed for text (4.5:1 on the page).
- **Text** (`paper-700`): body.
- **Ink** (`paper-900`): headings, prices, totals.
- **Dark Band** (`paper-900`, the ink): the promise strip above the header, with light text (`paper-200`, the phone number in white).

### Status

Nuxt UI's success, warning, error and info are their 700 shades, so their text reads at 4.5:1 or more.

- **Success** (`success`): "Disponibil" text; **Stock Dot** (`stock-dot`) beside it.
- **Error** (`error`): "Indisponibil", form errors, delete actions.
- Order statuses are neutral: colour is kept for stock and errors.

### Named Rules

**The One Orange Rule.** Orange marks the main action and where you are. Prices are ink. Orange is not used for decoration, large backgrounds or secondary buttons.

**The 4.5 Rule.** Any text, orange or grey, reaches 4.5:1 on its background. Lighter greys (`paper-400` and below) are for borders and icons only.

## Typography

**Font:** Source Sans 3 (narrow letters fit long product names in fewer lines), served by `@nuxt/fonts` from the shop itself. **Codes:** Source Code Pro for product codes (`font-mono`).

Tailwind's text sizes are one step larger than its defaults, because Source Sans runs small:

| Role          | Class       | Size / weight   |
| ------------- | ----------- | --------------- |
| Page title    | `text-4xl`  | 34 px / 700     |
| Section title | `text-2xl`  | 24 px / 600     |
| Card title    | `text-lg`   | 19 px / 600     |
| Body          | `text-base` | 17 px / 400     |
| Small, meta   | `text-sm`   | 15 px / 400     |
| Label, badge  | `text-xs`   | 13 px / 400-500 |

Prices use tabular figures and the format "23,66 lei", with a no-break space before "lei" (`formatAmount` in `shared/utils/format.ts`). Headings use sentence case. Fields stay at 16 px on phones so iOS doesn't zoom.

## Layout

Nuxt UI's container (up to 80 rem). Spacing steps 4, 8, 12, 16, 20, 24 and 32 px.

## Elevation & Depth

Flat. Surfaces are separated by 1 px borders. Only overlays (cart and favorites panels, menus, dropdowns, the search suggestions) use Nuxt UI's shadow.

## Shapes

One radius: `--ui-radius` is 4 px, and Tailwind's `rounded-sm`, `rounded-md` and `rounded-lg` all equal it (`main.css`), so Nuxt UI's buttons, fields, badges and cards match. `rounded-full` for round things (count bubbles, avatars, dots).

## Motion

Shared curves live in `app/assets/main.css` (`--motion-ease-out`, `--motion-ease-in-out`, `--motion-ease-drawer`), prefixed so they never shadow Tailwind's `--ease-out`. Transitions animate `transform`/`scale`/`opacity` only, stay under 300 ms, and ship with `prefers-reduced-motion: reduce` opacity-only fallbacks. Hover transforms (`PromoSlideshow`) are gated behind `@media (hover: hover) and (pointer: fine)`. Primary solid buttons give tactile press feedback (`active:scale-[0.97]`, `150 ms`).

## Components

### Buttons

- **Main action:** solid action orange, white text; darker on hover; grey with muted text when disabled, so it reads as unavailable (`app.config.ts`). The same on every page.
- **Secondary:** neutral outline (thin border, ink text).
- **Quiet:** neutral ghost (no fill until hover).
- **Link:** orange text.
- **Focus:** every focus outline is ink (`main.css`), about 16:1, because Nuxt UI's own is its colour at 25%, and thinner than Nuxt UI's 3 px: buttons and links 2 px (buttons with a 2 px gap), fields (inputs, steppers, text areas, selects) 1 px, which with their 1 px ink ring makes a 2 px edge.
- Primary touch controls are at least 44 px (compact footer links use 30 px rows on phones, matching desktop's rhythm). The close button of every panel and pop-up is 44 px (`app/app.config.ts`).

### Product card (signature component)

`app/components/product/Card.vue`, with `CardSkeleton.vue` as its loading shape. A white box with a 1 px border on the paper page; the border darkens on hover and the name underlines.

- **Photo:** square, on white, `object-contain` with 16 px padding. The skeleton shows until it loads, then it fades in (200 ms).
- **Heart:** a 44 px round ghost button over the photo's top right corner, white at 90% behind it; pale orange with an orange heart when the product is a favourite. Its label says what a click does ("Adauga la favorite" / "Sterge de la favorite").
- **Text**, 12 px padding, 6 px apart: the brand (`text-xs`, muted), the name (`text-sm`, up to three lines, always three lines tall so the rows below line up), "Cod:" with the code in Source Code Pro, and stock.
- **Bottom row**, at the bottom of the box: the price (`text-lg`, bold ink, tabular figures) and a 44 px orange cart button. While the add runs the button spins; after an add that worked it shows a tick for 1.5 s. It is grey when the product is unavailable.
- **One link:** the name's link covers the whole card, so a click anywhere opens the product; the heart and the cart button sit above it. Cards in one row are the same height (grids and the home carousels stretch them).

### Stock

A dot and a word: green dot "Disponibil", red dot "Indisponibil". No filled badges. An unavailable product promises no delivery time: its page keeps the delivery costs and drops the days.

### Inputs / Fields

White, thin ring, 4 px radius, label above, red asterisk on required fields, error text below in the error colour. Focus turns the edge ink, 2 px in all (see Buttons, Focus).

### Header

`app/components/Header.vue`. On a computer, three bands:

- **Promise strip** (dark band, scrolls away): free shipping from 350 lei and personal pickup in Sector 6, each with its icon; the phone with "Luni - Vineri, 9-18" and Contact on the right.
- **Header row** (white, 72 px, sticky with the bar): the logo, the search box (44 px), then Cont, Favorite (signed in only) and Cos as an icon with its name under it. Counts sit in an action-orange bubble with white text; the cart counts its lines, not the quantity. Clicking Cont opens a bespoke white panel flush under the top row's bottom hairline and aligned with the right edge of the header (`w-64`, `rounded-b-sm`, `border-t-0` on desktop; full-width flush under the header on phones): primary orange `Autentificare` + neutral outline `Inregistrare` for guests, or a `bg-page` greeting header (`Salut <prenume>`), full-bleed account links and a `Deconectare` footer for signed-in customers.
- **Category bar** (white, 44 px): "Toate categoriile" (neutral raised `#F2F2F2` with `#E5E5E5` hover; ink with white text while open; on the home page, disabled without a downward chevron on `#F8F8F8` with no hover change while the docked categories column below is in view beneath the sticky header, then re-enabled with its chevron once scrolled past it), then the biggest categories (three under 1280 px, five from there, listed in `BAR_CATEGORY_SLUGS`), a divider, Producatori and Recomandate. The current page's top category is underlined in the logo orange.

"Toate categoriile" opens a panel under the header on a click: every category on the left (pointing at one or focusing it picks it; the picked one is white with a logo-orange edge), its subcategories in three columns on the right, and "Toate produsele" in orange. Escape, the backdrop, a page change, focus leaving the header, or scrolling back into the home page's docked column closes it.

On a phone: a one-line dark band without icons: "Livrare gratuita de la 350 lei · 0751 022 882 (L-V, 9-18)" (fits down to 320 px), then the menu button, logo, account, heart and cart, with the search box under them; both rows stay at the top. The menu fills the screen: four outlined shortcuts (Recomandate, Producatori, Comenzile mele, Contact), then the categories, one level at a time with a back arrow.

A "Sari la continut" link is the first Tab stop on every page.

### Listing

`app/components/ProductList.vue` with `ProductFilters.vue`: category pages, search, brand pages and Recomandate. Everything sits on the paper page, without boxes around it.

- **Top:** the breadcrumb (with the parent on a subcategory page), then the title (`text-4xl`, bold ink). On a computer the filters are a 16 rem column on the left and the title sits over the products.
- **Filter column**, open on the page, groups split by thin lines: Categorii, Disponibilitate, Pret, Brand. Categorii on a category page links to the subcategory pages, resetting active filters while keeping sort and page size; the current line has a logo-orange edge. Elsewhere (search, brand, Recomandate) the lines filter the page (also resetting active filters) and show the 8 biggest first; the picked category becomes the breadcrumb's last step. A category is never a chip: it is where the shopper is, not a filter, so "Sterge tot" and the Filtreaza count leave it. Counts are muted on the right; a line with nothing left is muted, a brand with nothing left is disabled. Pret is two fields in lei plus the slider (`cleanPriceQuery` strips invalid values from the URL); Brand has a search and the 6 biggest until "Arata toate (N)". Checkboxes, switch and slider use the action orange.
- **Toolbar** over a thin line, in two rows: the count ("194 de produse", `formatProductCount`) with Sorteaza and the page size on the right, then the active filters as white round chips with a cross ("Sterge tot" from two up), wrapping onto more lines when needed.
- **Grid:** four columns on a computer, three on a tablet, two on a phone; numbered pages with "Pagina N din M".
- **Phone:** the categories as a row of round pills, then a white Filtreaza | Sorteaza bar that stays under the header, then the count and the chips. The current category is omitted from the pill row (already shown in the breadcrumb and heading), so the row starts flush left with the parent "Tot din ..." pill and the other siblings. The pills and the chips each stay on one line that scrolls sideways, with no scrollbar and a fade at the right end (`scroll-row` in `main.css`). Filtreaza opens a full-screen panel with the same groups (Categorii folded) and "Afiseaza N produse" in orange.
- **Empty:** a search with no results gets tips, six categories and the phone; filters that match nothing get "Sterge filtrele"; no column when there is nothing to filter.

### Cart and favorites panels

`app/components/CartSlideover.vue` (lines in `cart/PanelLine.vue`, free shipping in `cart/Shipping.vue`) and `FavoritesSlideover.vue`: side panels from the right, opened from the header (and the cart from "Vezi cosul" in the toast after an add). The checkout's summary lists the cart with the same line.

- **Title:** "Cosul tau" or "Favorite" with the count beside it in muted text ("(4 produse)", lines, like the header).
- **Line:** a 72 px white photo box, the name (ink, two lines at most and always two lines' room, so every line has the same height), "Cod:" in Source Code Pro; the delete button alone at the top right (grey 44 px icon), away from the quantity. Cart: a 36 px neutral stepper (stops at 1) and the line total in bold ink on the right, with "1,21 lei / buc." under it when the quantity is over 1; an out-of-stock line says "Indisponibil: sterge-l ca sa poti comanda" in red. Favorites: the stock dot, the price in bold ink and the 44 px orange cart button of the product card, grey when unavailable.
- **Cart footer:** "Adauga produse de X lei pentru livrare gratuita." over a 4 px ink bar, or "Livrare gratuita prin curier" with a green tick from 350 lei; the subtotal in bold ink; "Preturile includ TVA."; the solid orange "Continua spre livrare".
- **Empty:** a heading, one line of help and "Continua cumparaturile"; a guest's empty cart adds an outlined "Autentifica-te".
- **Toast after an add:** single horizontal row ("Produs adaugat in cos" on the left, orange "Vezi cosul" link separated by a vertical hairline from a quiet close button on the right), 5 s instead of 2.5. Global toaster (`app.vue`, `error.vue`) stacks toasts Sonner-style (`expand: false`) with no progress bar (`progress: false`).

### Checkout

`app/pages/checkout.vue` with the components in `app/components/checkout/`:

- **Parts:** a thin line above each, then the number in grey and the title in ink ("1. Livrare"). No filled number circles.
- **Options** (`Choices.vue`, `Choice.vue`): joined in one white box with a 1 px border, split by thin lines, side by side where there is room. Only the orange radio dot marks the picked one: no black or orange edge, no tint. The address and company lists use the same box. Keyboard focus draws the 2 px ink outline inside the option. In the pickup option, "Sector 6" links to the address and map on `/despre-noi#locatie`, in a new tab.

### Home page

`app/pages/index.vue` with components under `app/components/home/` (`CatalogHero.vue`, `Welcome.vue`, `PromoSlideshow.vue`, `Brands.vue`, `About.vue`) and `CategoryCarousel.vue`.

- **Docked categories and banner carousel** (`HomeCatalogHero`): full-width white band (`bg-white border-b border-default`) sitting flush under the header on desktop (`max-w-7xl`). A `#F8F8F8` (`bg-page`) 320 px column lists all 17 top-level categories with roving `tabindex` (`Up`/`Down`/`Home`/`End` move between categories; `Tab` or `Right` enters the subcategories panel directly and `Left` returns to the category), matching `#header-categories`; hovering or focusing a category highlights it (`bg-white` with a 3 px logo-orange left bar) and overlays the white subcategories panel (`h2`, "Toate produsele", 3 columns) right after the category rail in DOM order, flush over the banner carousel while setting `inert` and `aria-hidden="true"` on the occluded carousel. Clicking a category navigates to it; `Escape` (returning focus to the active category without reopening), clicking outside, or leaving the block hides the overlay so `Tab` reaches the visible banner carousel. Beside it, the banner carousel autoplays every 10 s (disabled under `prefers-reduced-motion`), pauses on hover, focus or open subcategories, and runs edge-to-edge flush under the header on phones.
- **Product rows:** `Produse recomandate` sits directly below the hero as a static product grid (`2×2` on phones, `3×3` on tablets, `5×2` on desktop, putting real products on the first screen without overwhelming mobile scroll), followed by the full-width white welcome band, then `Hartie copiator alba` and `Pixuri` as horizontal sliders (`Produse noi` follows as its own feature with an index migration). Every carousel `ProductRow` uses `basis-[46%]` on phones so the third card peeks in from the right edge, and turns the title bar's bottom border into a live `2 px` ink scroll-progress bar whenever the row overflows.
- **Welcome band** (`HomeWelcome`): full-width white band with top and bottom hairline borders (`bg-white border-y border-default`), with `h2` "Birotica si papetarie pentru birou, scoala si acasa", "Peste 10.000 de produse la preturi avantajoase.", the shop promises with icons and phone line, "Cautate des" (`h3`) as 44 px round `#F8F8F8` chips, and "Toate cele 17 categorii".
- **Featured slideshow** (`HomePromoSlideshow`): a full-width white band with top and bottom hairline borders (`bg-white border-y border-default`) just before `Producatori`, with three clickable product cutouts directly on the white surface (one large, two small on desktop; three equal squares on phones; subtle scale on hover) and a bottom control bar with dots, counter and round prev/next arrows. Showcases six core categories starting with `Organizare si arhivare` (`Hartie copiator A4 si A3` sits at the end so it doesn't repeat the copy paper carousel directly above), no autoplay.
- **Brands and about** (`HomeBrands`, `HomeAbout`): 18 static brand logos in one bordered white panel separated by 1 px lines (replacing the endless marquee), followed by the "Despre Timbirotica" paragraph.

### Footer

`app/components/Footer.vue`. Semantic `<footer>`, white surface with a 1 px top border (`max-w-7xl`).

- **Four columns:** logo and company details (Eurotimalex SRL, CUI, Reg. Com., Sector 6 address), `Magazin` (Toate categoriile, Produse recomandate, Producatori, Comenzile mele), `Informatii utile` (Termeni si conditii, Politica de confidentialitate, Livrare si retur, Despre noi, ANPC), and `Contact` (the heading links to `/contact` with a trailing orange arrow; plain `Telefon:`, `Email:`, and `Program: Luni - Vineri, 9-18` lines underneath). Column titles use `<h2>` so pages without an `<h2>` before the footer keep a valid heading order. On phones, links use `py-1` (~30 px rows) to match desktop's vertical rhythm.
- **Bottom bar** over a 1 px line: copyright on the left, separate SAL and SOL ANPC badge links (`rel="noopener noreferrer"`) on the right.

### Account and auth

`app/layouts/account.vue` with signed-in pages under `app/pages/user/{index,addresses,companies,orders}.vue` and auth pages under `app/pages/user/{login,register,forgot-password,reset-password,verify-email}.vue`.

- **Account layout:** `<h1>Contul meu</h1>` over a single horizontal underlined tab bar (`General`, `Adrese`, `Companii`, `Comenzi`), scrolling sideways on phones (`scroll-row`) with an orange bottom indicator and `aria-current="page"`.
- **General (`index.vue`):** open two-column editorial rows separated by a 1 px line directly on the paper page (`Date personale` and `Parola` / `Seteaza o parola` for Google-only accounts), without card wrappers.
- **Adrese and Companii (`addresses.vue`, `companies.vue`):** full-width section heading with an orange `+ Adauga` button, followed by open full-width rows separated by 1 px lines (`border-y divide-y`, no card wrapper). Default entries carry a neutral `Implicita` pill; company CUI and Reg. Com. render in `font-mono` (`translate="no"`); each row has an outlined `Editeaza` button and a 44 px delete icon.
- **Comenzi (`orders.vue`):** white bordered cards with a raised (`bg-elevated`) metadata bar (`#orderNumber` in `font-mono`, `Plasata pe`, `Total` in tabular `lei`, and a neutral status pill — red outline only for `cancelled`). Up to four order lines show inline with thumbnails, quantities and totals, followed by a footer bar with `Descarca proforma`, `Comanda din nou`, and `Detalii comanda`.
- **Auth pages (`login`, `register`, `forgot-password`, `reset-password`, `verify-email`):** open single-column layout (`max-w-md`) straight on the paper page with a real `<h1>`, friendly `"tu"` copy, keyboard-reachable `"Ai uitat parola?"`, Cloudflare Turnstile inside the form above the solid orange submit button, and a white outline `"Continua cu Google"` button below the `"sau"` divider.

### Information pages

`app/pages/contact.vue`, `app/pages/about.vue`, `app/pages/brands/index.vue`, `app/pages/terms-and-conditions.vue`, and `app/pages/privacy-policy.vue`. All sit open on `#F8F8F8` separated by 1 px rules (no card wrappers around prose or forms).

- **Contact (`contact.vue`):** two-column open layout (`max-w-5xl`): contact form with Turnstile inside and solid orange submit on the left, `Suport clienti` (phone, hours, email) and `Date companie` (CUI, Reg. Com., CAEN in `font-mono`, address) over a thin divider on the right.
- **Despre noi (`about.vue`):** two-column editorial rows (`Cine suntem` with monospace CUI/Reg. Com./CAEN; `Ridicare personala` `#locatie` with the formatted multi-line address in the left column beside the titled Google Map iframe; contact row with outlined `Formular de contact` button).
- **Producatori (`brands/index.vue`):** breadcrumb, brand count and live search input above one bordered white hairline grid (`-mr-px -mb-px` with `border-r border-b`, matching `HomeBrands`, keeping trailing empty cells white) with calm `bg-elevated` hover.
- **Legal pages (`terms-and-conditions.vue`, `privacy-policy.vue`):** sticky left `Cuprins` table of contents linking to every section (`scroll-mt-36`) beside a `65ch` Source Sans 3 reading column (keeping formal `"dumneavoastra"` legal wording and existing `#plata`, `#livrare`, `#retur`, `#cookies` anchors).

## Do's and Don'ts

### Do:

- **Do** keep the logo and `#F06225` as they are (brand commitment).
- **Do** keep the product card's skeleton and fade-in.
- **Do** use `primary` (action orange) for orange text and buttons, and `brand-500` only for the logo, count bubbles and active markers.
- **Do** use Nuxt UI's semantic classes (`text-muted`, `text-highlighted`, `bg-elevated`, `border-default`) in new code rather than `gray-*`.

### Don't:

- **Don't** put white text on `#F06225`, or use it for text.
- **Don't** colour prices or decoration orange.
- **Don't** use `paper-400` or lighter for text.
- **Don't** add shadows to cards or buttons, or a second radius.
