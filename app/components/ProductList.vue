<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'
import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { CategoryLink, CategoryLinks } from '~/components/ProductFilters.vue'
import { productPage } from '~/utils/productPage'
import { formatAmount, formatProductCount } from '~~/shared/utils/format'
import { cleanPriceQuery } from '~~/shared/utils/priceFilter'

type CategoryEntry = { label: string; to: string; children: { label: string; to: string }[] }

const props = defineProps<{
  title: string
  // What the page lists, sent to GET /api/products: q, category, brand or recommended.
  apiQuery: Record<string, string>
  emptyMessage: string
  breadcrumbs?: BreadcrumbItem[]
  // Category pages: the category, and its parent on a subcategory page. The
  // Categorii list then links to the subcategory pages instead of filtering.
  category?: CategoryEntry
  parentCategory?: CategoryEntry
}>()

const route = useRoute()

const limitOptions = [
  { label: '24 pe pagina', value: 24 },
  { label: '48 pe pagina', value: 48 },
  { label: '96 pe pagina', value: 96 }
]

const limit = computed({
  get: () => Number(route.query.limit) || 24,
  set: async (val) => {
    if (val === limit.value) return
    await navigateTo({ query: { ...route.query, limit: val, page: 1 } })
  }
})

const page = computed({
  get: () => Number(route.query.page) || 1,
  set: async (val) => {
    if (val === page.value) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    await navigateTo({ query: { ...route.query, page: val } })
  }
})

// Search results start sorted by relevance (the API's default when there is a
// search); other listings start with the newest products.
const isSearch = computed(() => !!props.apiQuery.q)

const sortOptions = computed(() => [
  ...(isSearch.value ? [{ label: 'Relevanta', value: 'relevance' }] : []),
  { label: 'Cele mai noi', value: 'default' },
  { label: 'Pret crescator', value: 'price-asc' },
  { label: 'Pret descrescator', value: 'price-desc' },
  { label: 'Nume: A-Z', value: 'name-asc' },
  { label: 'Nume: Z-A', value: 'name-desc' }
])

const sort = computed({
  get: () => (route.query.sort as string) || (isSearch.value ? 'relevance' : 'default'),
  set: async (val) => {
    if (val === sort.value) return
    await navigateTo({ query: { ...route.query, sort: val, page: 1 } })
  }
})

const fetchQuery = computed(() => {
  return {
    ...props.apiQuery,
    page: page.value,
    sort: sort.value,
    limit: limit.value,
    minPrice: route.query.minPrice,
    maxPrice: route.query.maxPrice,
    available: route.query.available,
    sub: route.query.sub,
    b: route.query.b
  }
})

const { data, status, error, refresh } = await useFetch('/api/products', {
  query: fetchQuery,
  watch: [fetchQuery]
})

// A failed load is an error, not an empty list. During server rendering the
// page gets the real status code, so search engines don't index "0 produse";
// in the browser (a filter or page change) the list offers a retry.
if (import.meta.server && error.value) {
  throw createError({ statusCode: error.value.statusCode ?? 500, fatal: true })
}

const products = computed(() => data.value?.products || [])
const total = computed(() => data.value?.total || 0)
const facets = computed(
  () => data.value?.facets || { price: null, brands: null, subcategories: null }
)

// A price that makes no sense (not a number, the minimum above the maximum)
// is taken out of the address; any other price stays, even on a category it
// doesn't narrow (cleanPriceQuery).
watch(
  () => [route.query.minPrice, route.query.maxPrice],
  ([rawMin, rawMax]) => {
    const kept = cleanPriceQuery(rawMin, rawMax)
    if (kept.minPrice === rawMin && kept.maxPrice === rawMax) return
    const next: LocationQueryRaw = {
      ...route.query,
      minPrice: undefined,
      maxPrice: undefined,
      ...kept
    }
    for (const k of Object.keys(next)) {
      if (next[k] === undefined || next[k] === '') delete next[k]
    }
    return navigateTo({ query: next }, { replace: true })
  },
  { immediate: true }
)

const hideBrand = computed(() => !!props.apiQuery.brand)

const slugList = (value: LocationQuery[string] | undefined) =>
  typeof value === 'string' ? value.split(',').filter(Boolean) : []
const subSlugs = computed(() => slugList(route.query.sub))
const brandSlugs = computed(() => (hideBrand.value ? [] : slugList(route.query.b)))

const withQuery = (changes: LocationQueryRaw): LocationQueryRaw => {
  const next: LocationQueryRaw = { ...route.query, ...changes, page: undefined }
  for (const k of Object.keys(next)) {
    if (next[k] === undefined || next[k] === '') delete next[k]
  }
  return next
}

// The Categorii list. On a category page its lines are the subcategory pages,
// and the filters, sort and page size go along; elsewhere a line filters this
// page by category.
const carriedQuery = computed(() => {
  const kept: LocationQueryRaw = {}
  for (const key of ['available', 'b', 'minPrice', 'maxPrice', 'sort', 'limit']) {
    if (route.query[key] != null) kept[key] = route.query[key]
  }
  return kept
})
const categoryPage = (to: string) => ({
  name: 'c-slug' as const,
  params: { slug: to.replace(/^\/c\//, '') },
  query: carriedQuery.value
})
const categoryLinks = computed<CategoryLinks | null>(() => {
  const facetItems = facets.value.subcategories ?? []
  if (props.category && props.parentCategory) {
    const parent = props.parentCategory
    return {
      all: {
        key: 'all',
        label: `Tot din ${parent.label}`,
        to: categoryPage(parent.to),
        count: null,
        current: false
      },
      items: [...parent.children]
        .sort((x, y) => x.label.localeCompare(y.label, 'ro'))
        .map((child) => ({
          key: child.to,
          label: child.label,
          to: categoryPage(child.to),
          count: null,
          current: child.to === props.category?.to
        }))
    }
  }
  if (props.category) {
    if (!facetItems.length) return null
    return {
      all: {
        key: 'all',
        label: `Tot din ${props.category.label}`,
        to: { query: withQuery({ sub: undefined }) },
        count: null,
        current: !subSlugs.value.length
      },
      items: facetItems.map<CategoryLink>((sub) => ({
        key: sub.slug,
        label: sub.name,
        to: categoryPage(`/c/${sub.slug}`),
        count: sub.count,
        current: false
      }))
    }
  }
  // One category and nothing picked: nothing to choose between.
  if (facetItems.length < 2 && !subSlugs.value.length) return null
  return {
    all: {
      key: 'all',
      label: isSearch.value ? 'Toate rezultatele' : 'Toate produsele',
      to: { query: withQuery({ sub: undefined }) },
      count: null,
      current: !subSlugs.value.length
    },
    shorten: true,
    items: facetItems.map<CategoryLink>((sub) => ({
      key: sub.slug,
      label: sub.name,
      to: { query: withQuery({ sub: sub.slug }) },
      count: sub.count,
      current: subSlugs.value.includes(sub.slug)
    }))
  }
})
// Search, brand and Recomandate: a category picked in the list is the last step
// of the breadcrumb, and the step before it goes back to the whole page.
const shownBreadcrumbs = computed<BreadcrumbItem[]>(() => {
  const items = props.breadcrumbs ?? []
  if (props.category || !subSlugs.value.length || !items.length) return items
  const picked = subSlugs.value.map((slug) => ({
    label: facets.value.subcategories?.find((s) => s.slug === slug)?.name ?? slug
  }))
  const last = items.at(-1)!
  return [
    ...items.slice(0, -1),
    { ...last, to: { query: withQuery({ sub: undefined }) } },
    ...picked
  ]
})

// The same lines as pills above the grid on a phone, without the empty ones.
const categoryPills = computed(() => {
  const links = categoryLinks.value
  if (!links) return []
  const items = links.items.filter((item) => item.count !== 0 || item.current)
  return links.all.current ? items : [links.all, ...items]
})
// The current pill is scrolled into the middle of its row, so a subcategory far
// down the list is in view when its page opens. Only the row scrolls, not the page.
const pillRow = useTemplateRef<HTMLElement>('pillRow')
const showCurrentPill = () => {
  const row = pillRow.value
  const pill = row?.querySelector<HTMLElement>('[aria-current="page"]')
  if (!row || !pill) return
  row.scrollLeft = pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2
}
// Publish the phone filter bar's height so scroll-padding-top keeps focused
// cards clear of both the sticky header and the filter bar on phones.
const phoneBar = useTemplateRef<HTMLElement>('phoneBar')
onMounted(showCurrentPill)
watch(phoneBar, (el, _, onCleanup) => {
  if (!el) {
    document.documentElement.style.setProperty('--sticky-bar-h', '0px')
    return
  }
  const sync = () => {
    const height = Math.round(el.getBoundingClientRect().height)
    document.documentElement.style.setProperty('--sticky-bar-h', `${height}px`)
  }
  sync()
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(sync)
  observer.observe(el)
  onCleanup(() => observer.disconnect())
})
onUnmounted(() => {
  document.documentElement.style.setProperty('--sticky-bar-h', '0px')
})
watch(
  () => categoryPills.value.find((pill) => pill.current)?.key,
  () => nextTick(showCurrentPill)
)

// Active filters, each removable. The category is where the shopper is, not a
// filter: it shows in the breadcrumb and the Categorii list instead.
const chips = computed(() => {
  const list: { key: string; label: string; to: LocationQueryRaw }[] = []
  if (route.query.available === '1')
    list.push({
      key: 'available',
      label: 'Doar disponibile',
      to: withQuery({ available: undefined })
    })
  for (const slug of brandSlugs.value) {
    const name = facets.value.brands?.find((b) => b.slug === slug)?.name ?? slug
    const rest = brandSlugs.value.filter((s) => s !== slug)
    list.push({ key: `b-${slug}`, label: name, to: withQuery({ b: rest.join(',') }) })
  }
  const price = cleanPriceQuery(route.query.minPrice, route.query.maxPrice)
  if (price.minPrice || price.maxPrice) {
    const min = Number(price.minPrice)
    const max = Number(price.maxPrice)
    const label =
      price.minPrice && price.maxPrice
        ? `${formatAmount(min)} - ${formatAmount(max)}\u00a0lei`
        : price.minPrice
          ? `De la ${formatAmount(min)}\u00a0lei`
          : `Pana la ${formatAmount(max)}\u00a0lei`
    list.push({
      key: 'price',
      label,
      to: withQuery({ minPrice: undefined, maxPrice: undefined })
    })
  }
  return list
})
const clearFilters = () =>
  navigateTo({
    query: withQuery({
      available: undefined,
      b: undefined,
      minPrice: undefined,
      maxPrice: undefined
    })
  })
const clearEmptyFilters = () =>
  navigateTo({
    query: withQuery({
      available: undefined,
      b: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      ...(chips.value.length === 0 && subSlugs.value.length > 0 ? { sub: undefined } : {})
    })
  })

// No products and no filters: there is nothing to filter, so no column.
const nothingToList = computed(
  () =>
    status.value === 'success' && total.value === 0 && !chips.value.length && !subSlugs.value.length
)

const isFiltersOpen = ref(false)
// The panel's button shows the new count; a link inside it (a category) leaves the page.
watch(
  () => route.path,
  () => (isFiltersOpen.value = false)
)

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const { data: categoryTree } = useCategoryTree()
const firstCategories = computed(() => (categoryTree.value ?? []).slice(0, 6))
</script>

<template>
  <UContainer class="pt-4 pb-16 lg:pt-6">
    <UBreadcrumb
      v-if="shownBreadcrumbs.length"
      :items="shownBreadcrumbs"
      :ui="{ link: 'text-sm', separatorIcon: 'size-4' }"
      class="mb-3 [&_li]:shrink-0 [&_li:last-child]:min-w-0 [&_li:last-child]:shrink [&_ol]:flex-nowrap [&_ol]:overflow-hidden"
    />

    <!-- The title comes first in the page, then the filters, then the products;
         on a computer the filters sit in a column on the left. -->
    <div
      :class="
        nothingToList
          ? ''
          : 'lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8'
      "
    >
      <h1
        class="text-3xl font-bold text-pretty wrap-anywhere text-highlighted lg:col-start-2 lg:text-4xl"
      >
        {{ title }}
      </h1>

      <aside
        v-if="!nothingToList"
        class="hidden lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block"
        aria-label="Filtre"
      >
        <ProductFilters :facets="facets" :categories="categoryLinks" :hide-brand="hideBrand" />
      </aside>

      <div v-if="!nothingToList" class="min-w-0 lg:col-start-2">
        <!-- Categories on a phone: a row of pills -->
        <nav
          v-if="categoryPills.length"
          ref="pillRow"
          class="-mx-4 mt-4 scroll-row flex gap-2 pl-4 sm:-mx-6 sm:pl-6 lg:hidden"
          aria-label="Categorii"
        >
          <ULink
            v-for="pill in categoryPills"
            :key="pill.key"
            :to="pill.to"
            raw
            class="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border bg-default px-3.5 text-sm text-highlighted"
            :class="
              pill.current
                ? 'border-brand-500 font-semibold outline -outline-offset-2 outline-brand-500'
                : 'border-default'
            "
            :aria-current="pill.current ? 'page' : undefined"
          >
            {{ pill.label }}
            <span v-if="pill.count !== null" class="text-xs text-muted tabular-nums">
              {{ pill.count }}
            </span>
          </ULink>
        </nav>

        <!-- Phone bar: Filtreaza | Sorteaza, sitting flush under the sticky
             header via --header-h while the page scrolls (-1px overlaps the
             header's bottom border so the hairline never doubles) -->
        <div
          ref="phoneBar"
          class="sticky top-[calc(var(--header-h)-1px)] z-30 -mx-4 mt-3 grid grid-cols-2 border-y border-default bg-default sm:-mx-6 lg:hidden"
        >
          <button
            type="button"
            class="flex min-h-12 items-center justify-center gap-2 border-r border-default text-base font-semibold text-highlighted hover:bg-elevated"
            @click="isFiltersOpen = true"
          >
            <UIcon name="i-lucide-sliders-horizontal" class="size-5" />
            Filtreaza
            <span
              v-if="chips.length"
              class="flex size-6 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-paper-900"
            >
              <span class="sr-only">, filtre active: </span>{{ chips.length }}
            </span>
          </button>
          <USelect
            v-model="sort"
            :items="sortOptions"
            value-key="value"
            label-key="label"
            variant="none"
            icon="i-lucide-arrow-up-down"
            aria-label="Sorteaza"
            class="min-h-12 w-full justify-center text-base font-semibold text-highlighted"
            :ui="{ leadingIcon: 'text-highlighted', trailingIcon: 'text-muted' }"
          />
        </div>

        <!-- The count with sort and page size on one line; the active filters
             under it (wrapping on a computer, one scrolling line on a phone) -->
        <div class="mt-3 lg:mt-5 lg:border-b lg:border-default lg:pb-4">
          <div class="flex items-center gap-2">
            <p
              v-if="!error"
              class="font-semibold text-highlighted tabular-nums transition-opacity"
              :class="status === 'pending' && data ? 'opacity-60' : ''"
              aria-live="polite"
            >
              {{ status === 'pending' && !data ? 'Se incarca...' : formatProductCount(total) }}
            </p>
            <div class="ml-auto hidden items-center gap-2 lg:flex">
              <span class="text-sm text-muted">Sorteaza</span>
              <USelect
                v-model="sort"
                :items="sortOptions"
                value-key="value"
                label-key="label"
                color="neutral"
                aria-label="Sorteaza"
                class="w-44"
              />
              <USelect
                v-model="limit"
                :items="limitOptions"
                value-key="value"
                label-key="label"
                color="neutral"
                aria-label="Produse pe pagina"
                class="w-36"
              />
            </div>
          </div>
          <div
            v-if="chips.length"
            class="-mx-4 mt-3 scroll-row flex gap-2 pl-4 sm:-mx-6 sm:pl-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:[mask-image:none] lg:pr-0 lg:pl-0"
          >
            <ULink
              v-for="chip in chips"
              :key="chip.key"
              :to="{ query: chip.to }"
              raw
              class="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-default bg-default pr-2.5 pl-3.5 text-sm text-highlighted hover:border-paper-400 lg:min-h-9"
              :aria-label="`Sterge filtrul ${chip.label}`"
            >
              {{ chip.label }}
              <UIcon name="i-lucide-x" class="size-4 text-muted" />
            </ULink>
            <button
              v-if="chips.length > 1"
              type="button"
              class="min-h-11 shrink-0 px-2 text-sm text-primary underline-offset-2 hover:underline lg:min-h-9"
              @click="clearFilters"
            >
              Sterge tot
            </button>
          </div>
        </div>

        <div
          v-if="status === 'pending'"
          class="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-4"
        >
          <ProductCardSkeleton v-for="i in limit" :key="i" />
        </div>
        <div v-else-if="error" class="space-y-4 py-12 text-center text-muted">
          <p>Nu am putut incarca produsele.</p>
          <UButton color="neutral" variant="outline" icon="i-lucide-rotate-ccw" @click="refresh()">
            Reincearca
          </UButton>
        </div>
        <template v-else-if="products.length">
          <div class="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            <ProductCard
              v-for="product in products"
              :key="product.id"
              :to="productPage(product)"
              :product="product"
            />
          </div>
          <div v-if="pageCount > 1" class="mt-10 flex flex-col items-center gap-3">
            <UPagination
              v-model:page="page"
              :total="total"
              :items-per-page="limit"
              color="neutral"
              variant="ghost"
              active-color="primary"
              active-variant="solid"
            />
            <p class="text-sm text-muted tabular-nums">Pagina {{ page }} din {{ pageCount }}</p>
          </div>
        </template>
        <!-- Filters that match nothing -->
        <div v-else class="mt-8 max-w-xl">
          <p class="text-lg font-semibold text-highlighted">
            Niciun produs nu se potriveste filtrelor alese.
          </p>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-rotate-ccw"
            class="mt-4"
            @click="clearEmptyFilters"
          >
            Sterge filtrele
          </UButton>
        </div>
      </div>

      <!-- Nothing to list: a search gets help to go on -->
      <div v-else-if="isSearch" class="mt-6 max-w-2xl border-t border-default pt-6">
        <h2 class="text-2xl font-semibold wrap-anywhere text-highlighted">
          Nu am gasit produse pentru "{{ apiQuery.q }}"
        </h2>
        <ul class="mt-3 list-disc space-y-1 pl-5">
          <li>Verifica scrierea sau incearca un cuvant mai scurt.</li>
          <li>
            <span>Cauta dupa codul produsului, de exemplu </span>
            <span class="font-mono text-highlighted" translate="no">DLEQ300</span>.
          </li>
        </ul>
        <template v-if="firstCategories.length">
          <h3 class="mt-5 font-semibold text-highlighted">Sau alege o categorie</h3>
          <div class="mt-2 flex flex-wrap gap-2">
            <ULink
              v-for="cat in firstCategories"
              :key="cat.id"
              :to="cat.to"
              raw
              class="flex min-h-10 items-center rounded-full border border-default bg-default px-4 text-sm text-highlighted hover:border-paper-400"
            >
              {{ cat.label }}
            </ULink>
          </div>
        </template>
        <p class="mt-6">
          <span>Nu gasesti ce cauti? Suna-ne la </span>
          <a href="tel:+40751022882" class="font-semibold whitespace-nowrap text-primary">
            0751 022 882
          </a>
          <span> (L-V, 9-18) sau </span>
          <ULink :to="{ name: 'contact' }" class="font-semibold text-primary">scrie-ne</ULink>.
        </p>
      </div>
      <p v-else class="mt-6 text-muted">{{ emptyMessage }}</p>
    </div>

    <!-- The filters on a phone -->
    <USlideover
      v-model:open="isFiltersOpen"
      side="left"
      title="Filtre"
      :ui="{ content: 'max-w-none sm:max-w-md', body: 'overscroll-contain p-0 sm:p-0' }"
    >
      <template #body>
        <ProductFilters
          :facets="facets"
          :categories="categoryLinks"
          :hide-brand="hideBrand"
          in-panel
        />
      </template>
      <template #footer>
        <div class="flex w-full gap-2">
          <UButton
            color="neutral"
            variant="outline"
            size="xl"
            :disabled="!chips.length"
            @click="clearFilters"
          >
            Sterge tot
          </UButton>
          <UButton
            color="primary"
            size="xl"
            block
            class="flex-1"
            :loading="status === 'pending'"
            @click="isFiltersOpen = false"
          >
            Afiseaza {{ formatProductCount(total) }}
          </UButton>
        </div>
      </template>
    </USlideover>
  </UContainer>
</template>
