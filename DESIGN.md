---
name: Timbirotica
description: Online shop for office supplies and stationery
colors:
  brand-orange: '#F06225'
  action-orange: '#C64200'
  action-orange-hover: '#A83A00'
  page: '#FAF7F2'
  surface: '#FFFFFF'
  ink: '#1D1914'
  text: '#45403A'
  text-muted: '#77716B'
  border: '#E9E5E0'
  border-strong: '#D9D3CC'
  raised: '#F3EFE9'
  dark-band: '#2A2520'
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

> **Status: foundations set on 11 December 2026.** The tokens below (colour, type, radius, focus, button states) are live in `app/assets/main.css` and `app/app.config.ts`. The page sections (header, product card, listing, product page, cart, checkout, home, footer, account, information pages) are rebuilt on them one at a time. Until a section is rebuilt it keeps its old layout and component classes, drawn in these tokens. Entries marked **Target** describe a section not rebuilt yet.

## Overview

A calm, practical office-supply shop for companies and individuals alike. A warm paper-coloured page with white panels, thin borders and no shadows; dense, so many products fit on a screen. Orange is used for one thing, acting or buying, and the shop's promises (phone, personal pickup, proforma for companies, free shipping) are shown where people decide.

**Key Characteristics:**

- One accent: orange for the main action and the current place, never decoration.
- One warm grey family (`paper`), tinted toward the orange.
- One radius, 4 px.
- Flat: borders separate surfaces; only overlays (panels, menus) float.
- One readable font, Source Sans 3, with codes in Source Code Pro.

## Colors

### Primary

- **Action Orange** (`action-orange`, `brand-600`): the main button ("Adauga in cos", "Plaseaza comanda", "Continua"), links and other orange text. 5.0:1 with white text, 4.8:1 as text on the page. Nuxt UI's `primary` is this shade (`--ui-primary`).
- **Action Orange Hover** (`brand-700`): the main button on hover and press.
- **Brand Orange** (`brand-orange`, `brand-500`): the logo's colour. The logo, the cart count and the active marker (an underline or a dot). Never text or a fill under white text (3.2:1 with white).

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
- **Dark Band** (`paper-800`): the promise line above the header, with white text (Target).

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

Prices use tabular figures and the format "23,66 lei" (Target). Headings use sentence case. Fields stay at 16 px on phones so iOS doesn't zoom.

## Layout

Nuxt UI's container (up to 80 rem). Spacing steps 4, 8, 12, 16, 20, 24 and 32 px. Page and section layouts are set by each page section as it is rebuilt.

## Elevation & Depth

Flat. Surfaces are separated by 1 px borders. Only overlays (cart and favorites panels, menus, dropdowns, the search suggestions) use Nuxt UI's shadow.

## Shapes

One radius: `--ui-radius` is 4 px, and Tailwind's `rounded-sm`, `rounded-md` and `rounded-lg` all equal it (`main.css`), so Nuxt UI's buttons, fields, badges and cards match. `rounded-full` for round things (count bubbles, avatars, dots).

## Components

### Buttons

- **Main action:** solid action orange, white text; darker on hover; grey with muted text when disabled, so it reads as unavailable (`app.config.ts`). The same on every page.
- **Secondary:** neutral outline (thin border, ink text).
- **Quiet:** neutral ghost (no fill until hover).
- **Link:** orange text.
- **Focus:** every button has a 2 px outline with a 2 px gap, and every focus outline is ink (`main.css`), about 16:1, because Nuxt UI's own is its colour at 25%.
- Touch targets are at least 44 px (Target).

### Product card (signature component, Target)

A thin white box on the paper page: the square photo on white with the skeleton and fade-in, a heart over the photo's corner, the brand, the name (three lines), "Cod:" in Source Code Pro, stock as a coloured dot and a word, the price in bold ink, and a small orange cart button next to it.

### Stock (Target)

A dot and a word: green dot "Disponibil", red dot "Indisponibil". No filled badges.

### Inputs / Fields

White, thin ring, 4 px radius, label above, red asterisk on required fields, error text below in the error colour. Focus adds an orange ring.

### Header (Target)

A dark promise line (phone, free shipping from 200 lei, personal pickup, proforma for companies), then logo, search and account, favorites and cart, then the category bar with the current category underlined in the logo orange.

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
