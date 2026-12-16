<script setup lang="ts">
// Shared site footer (section 9): logo + company details, Magazin, Informatii
// utile, Contact (title links to /contact), and bottom legal bar with ANPC
// SAL/SOL badges. Uses h2 headings so pages without an h2 before the footer
// keep a valid heading outline.
const year = useState('footer-year', () => new Date().getFullYear())

const shopLinks = [
  { label: 'Toate categoriile', to: { name: 'c' as const } },
  { label: 'Produse recomandate', to: { name: 'featured-products' as const } },
  { label: 'Producatori', to: { name: 'brands' as const } },
  { label: 'Comenzile mele', to: { name: 'user-orders' as const } }
]

const infoLinks = [
  { label: 'Termeni si conditii', to: { name: 'terms-and-conditions' as const } },
  { label: 'Politica de confidentialitate', to: { name: 'privacy-policy' as const } },
  {
    label: 'Livrare si retur',
    to: { name: 'terms-and-conditions' as const, hash: '#livrare' }
  },
  { label: 'Despre noi', to: { name: 'about' as const } }
]

const linkClass =
  'inline-flex items-center text-muted transition-colors hover:text-primary max-sm:py-1'
</script>

<template>
  <footer class="border-t border-default bg-white">
    <UContainer class="max-w-7xl py-10 lg:py-12">
      <div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
        <div class="flex flex-col gap-3">
          <NuxtLink :to="{ name: 'index' }" class="w-fit">
            <NuxtImg src="/logo.svg" alt="Timbirotica" width="150" height="28" class="h-7 w-auto" />
          </NuxtLink>
          <h2 class="sr-only">Date comerciale</h2>
          <ul class="space-y-1 text-sm text-muted">
            <li class="font-semibold text-highlighted">Eurotimalex SRL</li>
            <li>CUI: <span translate="no">RO18034200</span></li>
            <li>Reg. Com.: <span translate="no">J2005017160400</span></li>
            <li>Strada Drumul Taberei Nr. 92</li>
            <li>Sector 6, Bucuresti</li>
          </ul>
        </div>

        <div>
          <h2 class="text-sm font-semibold text-highlighted">Magazin</h2>
          <ul class="mt-1.5 space-y-0 text-sm sm:mt-3 sm:space-y-2">
            <li v-for="link in shopLinks" :key="link.label">
              <NuxtLink :to="link.to" :class="linkClass">{{ link.label }}</NuxtLink>
            </li>
          </ul>
        </div>

        <div>
          <h2 class="text-sm font-semibold text-highlighted">Informatii utile</h2>
          <ul class="mt-1.5 space-y-0 text-sm sm:mt-3 sm:space-y-2">
            <li v-for="link in infoLinks" :key="link.label">
              <NuxtLink :to="link.to" :class="linkClass">{{ link.label }}</NuxtLink>
            </li>
            <li>
              <a
                href="https://anpc.ro/"
                target="_blank"
                rel="noopener noreferrer"
                :class="[linkClass, 'gap-0.5']"
              >
                ANPC
                <UIcon
                  name="i-lucide-arrow-up-right"
                  class="size-3 shrink-0 -translate-y-1"
                  aria-hidden="true"
                />
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 class="text-sm font-semibold text-highlighted">
            <NuxtLink
              :to="{ name: 'contact' }"
              class="inline-flex items-center gap-1 transition-colors hover:text-primary max-sm:py-1"
            >
              Contact
              <UIcon name="i-lucide-arrow-right" class="size-4 text-primary" aria-hidden="true" />
            </NuxtLink>
          </h2>
          <ul class="mt-1.5 space-y-0 text-sm text-muted sm:mt-3 sm:space-y-2">
            <li>
              <span>Telefon: </span>
              <a
                href="tel:+40751022882"
                class="inline-flex items-center whitespace-nowrap transition-colors hover:text-primary max-sm:py-1"
                >0751 022 882</a
              >
            </li>
            <li>
              <span>Email: </span>
              <a
                href="mailto:eurotimalex@yahoo.com"
                class="inline-flex items-center transition-colors hover:text-primary max-sm:py-1"
                >eurotimalex@yahoo.com</a
              >
            </li>
            <li class="max-sm:py-1">Program: Luni - Vineri, 9-18</li>
          </ul>
        </div>
      </div>

      <div
        class="mt-10 flex flex-col items-start justify-between gap-4 border-t border-default pt-6 sm:flex-row sm:items-center"
      >
        <p class="text-xs text-muted">© {{ year }} Eurotimalex SRL · Timbirotica</p>
        <div class="flex flex-wrap items-center gap-2">
          <a href="https://reclamatiisal.anpc.ro/" target="_blank" rel="noopener noreferrer">
            <img
              src="https://cdn.timbirotica.ro/uploads/footer/sal.webp"
              alt="Solutionarea alternativa a litigiilor (SAL)"
              width="160"
              height="40"
              loading="lazy"
              class="h-8 w-auto"
            />
          </a>
          <a
            href="https://consumer-redress.ec.europa.eu/index_ro"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              src="https://cdn.timbirotica.ro/uploads/footer/sol.webp"
              alt="Solutionarea online a litigiilor (SOL)"
              width="160"
              height="40"
              loading="lazy"
              class="h-8 w-auto"
            />
          </a>
        </div>
      </div>
    </UContainer>
  </footer>
</template>
