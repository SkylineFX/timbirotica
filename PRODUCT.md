# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two groups, equally important:

- **Businesses**: someone buying supplies for an office or a small company. They often order the same things again, bill the order to a company (CUI, trade register number) and pay by bank transfer on a proforma invoice.
- **Individuals**: people buying for home or school, billed as a private person.

Both shop on phones and on desktop computers.

## Product Purpose

Timbirotica is the online shop of Eurotimalex SRL, a small Bucharest company that sells office supplies and stationery. A customer finds a product, adds it to the cart and places an order from an account with a confirmed email address. The shop emails a proforma invoice. Customers can also order by phone or email. Success means a customer finds what they need quickly, trusts the price and the stock status, and orders without needing help, or reaches a person easily when they do.

## Positioning

- **Good prices**: brand-name supplies at prices below the usual market listing.
- **Personal service**: a small company with a person on the phone (Monday to Friday, 09:00 to 18:00) and orders that can be picked up from its office in Sector 6, Bucharest.
- **Simple ordering**: find a product by name or product code, order it in a few steps, and order the same things again from the order history.

## Operating Context

- Delivery by courier anywhere in Romania, free from 200 RON, otherwise 30 RON; or pickup from the office.
- Payment by bank transfer on the emailed proforma. Cash on delivery exists in the code but is switched off for now (`cashPaymentEnabled` in `app/pages/checkout.vue`).
- Customers change or cancel orders through the contact form or by phone.
- Signed-in customers keep delivery addresses, companies for billing, favorites and their order history.

## Capabilities and Constraints

- Catalog of about 10,700 products from 52 brands in 162 categories, refreshed from supplier data. Product names arrive in uppercase, and product photos are supplier photos on white.
- Stock status is only "available" or "unavailable"; there are no quantities on display.
- Prices include VAT and are shown in RON.
- Customer-facing text is Romanian without diacritics.
- Built with Nuxt 4, Nuxt UI 4 and Tailwind CSS, running on Cloudflare Workers. A new component is built on Nuxt UI or with Tailwind, not with another UI library.
- No dark mode.
- Icons are Lucide only (plus the Google logo on sign-in), bundled at build time.
- The product card's loading skeleton and image fade-in stay.

## Brand Commitments

- Name: Timbirotica. Logo: `public/logo.svg`, with its orange `#F06225`.
- Voice: friendly "tu" across the shop ("Ai o intrebare?", "Iti multumim"); formal "dumneavoastra" only in legal texts (terms, privacy). Romanian without diacritics everywhere.

## Evidence on Hand

- Real product photos and descriptions for the whole catalog, and brand logos (`cdn.timbirotica.ro`).
- Brand banners for the home page carousel (Faber-Castell, Fellowes, Leuchtturm) on `cdn.timbirotica.ro/uploads/banners/`.
- Company details (legal name, CUI, trade register number, address, phone) for the footer, contact and about pages.
- The ANPC dispute-resolution badges the law requires.
- There are no customer reviews, ratings, testimonials, customer counts or awards. Don't invent any.

## Product Principles

1. Finding the product comes first: search by name or code, clear categories and filters, and nothing in the way of the product list.
2. Price and stock status are always visible and never misleading.
3. A real person is always one step away: the phone number and the contact form are easy to find.
4. Repeat business buyers are served as well as first-time visitors: reordering, saved companies and addresses, proforma invoices.
5. The shop stays fast and plain on any phone.

## Accessibility & Inclusion

- Pinch-to-zoom stays on; form fields use 16 px text on phones so iOS doesn't zoom them.
- Every focus outline keeps at least 3:1 contrast (see `app/app.config.ts`).
- Text and controls aim for WCAG 2.2 AA contrast.
