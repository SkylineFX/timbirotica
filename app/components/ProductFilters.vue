<script lang="ts">
import type { LocationQueryRaw, RouteLocationRaw } from 'vue-router'

export type FacetItem = { slug: string; name: string; count: number }
export type Facets = {
  price: { min: number; max: number } | null
  brands: FacetItem[] | null
  subcategories: FacetItem[] | null
}
/** A line of the Categorii list: a subcategory page, or a category filter on the same page. */
export type CategoryLink = {
  key: string
  label: string
  to: RouteLocationRaw
  // Products under the other filters; null where the API doesn't give it (a subcategory's siblings).
  count: number | null
  current: boolean
}
export type CategoryLinks = {
  all: CategoryLink
  items: CategoryLink[]
  // A filter across many categories (search, brand): the biggest ones first, then "Arata toate".
  shorten?: boolean
}

// Brands, and categories in a shortened list, shown before "Arata toate".
const BRANDS_SHOWN = 6
const CATEGORIES_SHOWN = 8
</script>

<script setup lang="ts">
// The listing's filters: the column on a computer, the panel on a phone. Every
// change goes into the address at once (ProductList fetches from it).
const props = defineProps<{
  facets: Facets
  categories: CategoryLinks | null
  hideBrand?: boolean
  // In the phone panel: bigger rows, and the categories folded (the pills above the grid show them).
  inPanel?: boolean
}>()

const route = useRoute()

const updateQuery = (changes: Record<string, string | undefined>) => {
  const next: LocationQueryRaw = { ...route.query, ...changes, page: undefined }
  for (const k of Object.keys(next)) {
    if (next[k] === undefined || next[k] === '') delete next[k]
  }
  return navigateTo({ query: next })
}

const row = computed(() => (props.inPanel ? 'min-h-11 text-base' : 'min-h-8 text-sm'))
const sectionClass = computed(() =>
  props.inPanel
    ? 'border-b border-default px-4 py-5 last:border-0 sm:px-6'
    : 'border-b border-default py-5 first:pt-0 last:border-0'
)

// Categories
const categoriesOpen = ref(!props.inPanel)
const currentCategory = computed(() => {
  if (!props.categories) return null
  const current = props.categories.items.find((item) => item.current)
  return current?.label ?? (props.categories.all.current ? props.categories.all.label : null)
})

const allCategories = ref(false)
const categoryItems = computed(() => {
  const links = props.categories
  if (!links) return []
  if (!links.shorten || allCategories.value || links.items.length <= CATEGORIES_SHOWN + 2)
    return links.items
  const biggest = new Set(
    [...links.items]
      .sort((x, y) => (y.count ?? 0) - (x.count ?? 0))
      .slice(0, CATEGORIES_SHOWN)
      .map((item) => item.key)
  )
  return links.items.filter((item) => biggest.has(item.key) || item.current)
})
const hiddenCategories = computed(
  () => (props.categories?.items.length ?? 0) - categoryItems.value.length
)

// Stock
const onlyAvailable = computed({
  get: () => route.query.available === '1',
  set: (val: boolean) => updateQuery({ available: val ? '1' : undefined })
})

// Price: two fields and the slider, in whole lei at the edges. A field applies
// when it is left or Enter is pressed, the slider when it is let go.
const bounds = computed(() => {
  const price = props.facets.price
  return price ? { min: Math.floor(price.min), max: Math.ceil(price.max) } : null
})
const showPrice = computed(() => !!bounds.value && bounds.value.min < bounds.value.max)

const queryPrice = (value: unknown, fallback: number) => {
  const n = typeof value === 'string' && value !== '' ? Number(value) : NaN
  return Number.isFinite(n) ? n : fallback
}
// "12" or "12,50": whole lei without decimals, so the fields read like prices people type.
const fieldText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','))
// Reads "12", "12,5", "12.5" and "1.200,50".
const parseField = (text: string) => {
  const plain = text.replace(/\s|lei/gi, '')
  return Number(plain.includes(',') ? plain.replace(/\./g, '').replace(',', '.') : plain)
}

const range = ref<number[]>([0, 0])
const minText = ref('')
const maxText = ref('')
// The fields show the price as the shopper set it, even outside this
// category's range; the slider shows it within the range.
const syncPrice = () => {
  if (!bounds.value) return
  const { min, max } = bounds.value
  const setMin = queryPrice(route.query.minPrice, min)
  const setMax = queryPrice(route.query.maxPrice, max)
  minText.value = fieldText(setMin)
  maxText.value = fieldText(setMax)
  const lo = Math.min(Math.max(setMin, min), max)
  const hi = Math.min(Math.max(setMax, min), max)
  range.value = lo <= hi ? [lo, hi] : [min, max]
}
watch(
  () => [bounds.value?.min, bounds.value?.max, route.query.minPrice, route.query.maxPrice],
  syncPrice,
  { immediate: true }
)

// A limit at the edge of the range, or an empty field, is no limit.
const categoriesId = useId()
const setPrice = async (lo: number | null, hi: number | null) => {
  const swap = lo !== null && hi !== null && lo > hi
  const changed = await updateQuery({
    minPrice: (swap ? hi : lo) === null ? undefined : String(swap ? hi : lo),
    maxPrice: (swap ? lo : hi) === null ? undefined : String(swap ? lo : hi)
  })
  syncPrice()
  return changed
}
// The slider can't go past the range: its ends mean no limit.
const applySlider = () => {
  if (!bounds.value) return
  const [lo = bounds.value.min, hi = bounds.value.max] = range.value
  setPrice(lo > bounds.value.min ? lo : null, hi < bounds.value.max ? hi : null)
}
// A typed price stays as typed (from 0 up). A field left at the range's edge
// is no limit, unless that price is the one already set.
const setInQuery = (value: unknown) => {
  const n = typeof value === 'string' && value !== '' ? Number(value) : NaN
  return Number.isFinite(n) ? n : null
}
const fieldPrice = (text: string, current: number | null, edge: number | undefined) => {
  if (!text.trim()) return null
  const n = parseField(text)
  if (!Number.isFinite(n) || n < 0) return undefined
  if (n === current) return n
  return n === edge ? null : n
}
const applyFields = () => {
  const lo = fieldPrice(minText.value, setInQuery(route.query.minPrice), bounds.value?.min)
  const hi = fieldPrice(maxText.value, setInQuery(route.query.maxPrice), bounds.value?.max)
  if (lo === undefined || hi === undefined) syncPrice()
  else setPrice(lo, hi)
}
const onSlide = (value: number[] | undefined) => {
  if (!value) return
  minText.value = fieldText(value[0] ?? 0)
  maxText.value = fieldText(value[1] ?? 0)
}

// Brands: a search, then the biggest ones (and the picked ones) until "Arata toate".
const selectedBrands = computed(() =>
  typeof route.query.b === 'string' ? route.query.b.split(',').filter(Boolean) : []
)
const brandQuery = ref('')
const allBrands = ref(false)
watch(
  () => [route.path, route.query.sub],
  () => {
    brandQuery.value = ''
    allBrands.value = false
  }
)
const brandCount = computed(() => props.facets.brands?.length ?? 0)
const showBrand = computed(() => !props.hideBrand && brandCount.value > 0)
const brands = computed(() => {
  const list = props.facets.brands ?? []
  const needle = brandQuery.value.trim().toLowerCase()
  if (needle) return list.filter((b) => b.name.toLowerCase().includes(needle))
  if (allBrands.value) return list
  const biggest = new Set(
    [...list]
      .sort((x, y) => y.count - x.count)
      .slice(0, BRANDS_SHOWN)
      .map((b) => b.slug)
  )
  return list.filter((b) => biggest.has(b.slug) || selectedBrands.value.includes(b.slug))
})
const toggleBrand = (slug: string, on: boolean | 'indeterminate') => {
  const next =
    on === true ? [...selectedBrands.value, slug] : selectedBrands.value.filter((s) => s !== slug)
  updateQuery({ b: next.length ? next.join(',') : undefined })
}
</script>

<template>
  <div class="text-base">
    <!-- Categories: links to the subcategory pages, or a filter on a search -->
    <section v-if="categories" :class="sectionClass">
      <button
        v-if="inPanel"
        type="button"
        class="flex min-h-11 w-full items-center justify-between gap-2 text-left text-base font-semibold text-highlighted"
        :aria-expanded="categoriesOpen"
        :aria-controls="categoriesId"
        @click="categoriesOpen = !categoriesOpen"
      >
        <span class="flex min-w-0 items-baseline gap-2">
          Categorii
          <span
            v-if="!categoriesOpen && currentCategory"
            class="truncate text-sm font-normal text-muted"
          >
            {{ currentCategory }}
          </span>
        </span>
        <UIcon
          name="i-lucide-chevron-down"
          class="size-5 shrink-0 text-muted transition-transform motion-reduce:transition-none"
          :class="categoriesOpen ? 'rotate-180' : ''"
        />
      </button>
      <h2 v-else class="mb-3 text-base font-semibold text-highlighted">Categorii</h2>

      <div v-show="categoriesOpen" :id="categoriesId" :class="inPanel ? 'pt-2' : ''">
        <ULink
          :to="categories.all.to"
          class="mb-1 flex items-center border-l-2 pl-3 font-semibold"
          :class="[
            row,
            categories.all.current
              ? 'border-brand-500 text-highlighted'
              : 'border-transparent text-default hover:text-highlighted hover:underline'
          ]"
          :aria-current="categories.all.current ? 'page' : undefined"
          raw
        >
          {{ categories.all.label }}
        </ULink>
        <ul>
          <li v-for="item in categoryItems" :key="item.key">
            <ULink
              :to="item.to"
              class="flex items-center justify-between gap-3 border-l-2 pl-3"
              :class="[
                row,
                item.current
                  ? 'border-brand-500 font-semibold text-highlighted'
                  : item.count === 0
                    ? 'border-transparent text-muted hover:text-highlighted hover:underline'
                    : 'border-transparent text-default hover:text-highlighted hover:underline'
              ]"
              :aria-current="item.current ? 'page' : undefined"
              raw
            >
              <span>{{ item.label }}</span>
              <span v-if="item.count !== null" class="text-sm text-muted tabular-nums">
                {{ item.count }}
              </span>
            </ULink>
          </li>
        </ul>
        <button
          v-if="hiddenCategories > 0 || allCategories"
          type="button"
          class="mt-1 flex min-h-9 items-center gap-1 text-sm text-primary hover:underline"
          :aria-expanded="allCategories"
          @click="allCategories = !allCategories"
        >
          {{ allCategories ? 'Arata mai putine' : `Arata toate (${categories.items.length})` }}
          <UIcon
            name="i-lucide-chevron-down"
            class="size-4"
            :class="allCategories ? 'rotate-180' : ''"
          />
        </button>
      </div>
    </section>

    <!-- Stock -->
    <section :class="sectionClass">
      <h2 class="mb-3 text-base font-semibold text-highlighted">Disponibilitate</h2>
      <USwitch
        v-model="onlyAvailable"
        size="lg"
        :label="inPanel ? 'Doar produse disponibile' : 'Doar disponibile'"
        :ui="{ root: 'min-h-9 items-center', label: 'text-base font-normal text-default' }"
      />
    </section>

    <!-- Price -->
    <section v-if="showPrice && bounds" :class="sectionClass">
      <h2 class="mb-3 text-base font-semibold text-highlighted">Pret</h2>
      <div class="flex items-center gap-2">
        <UInput
          v-model="minText"
          inputmode="decimal"
          autocomplete="off"
          name="minPrice"
          aria-label="Pret minim, in lei"
          color="neutral"
          class="min-w-0 flex-1"
          :ui="{ base: 'tabular-nums', trailing: 'pointer-events-none' }"
          @change="applyFields"
          @keydown.enter="applyFields"
        >
          <template #trailing><span class="text-sm text-muted">lei</span></template>
        </UInput>
        <span class="text-muted" aria-hidden="true">-</span>
        <UInput
          v-model="maxText"
          inputmode="decimal"
          autocomplete="off"
          name="maxPrice"
          aria-label="Pret maxim, in lei"
          color="neutral"
          class="min-w-0 flex-1"
          :ui="{ base: 'tabular-nums', trailing: 'pointer-events-none' }"
          @change="applyFields"
          @keydown.enter="applyFields"
        >
          <template #trailing><span class="text-sm text-muted">lei</span></template>
        </UInput>
      </div>
      <USlider
        v-model="range"
        :min="bounds.min"
        :max="bounds.max"
        :step="1"
        class="mt-5 px-1"
        aria-label="Interval de pret"
        @update:model-value="onSlide"
        @change="applySlider"
      />
    </section>

    <!-- Brand -->
    <section v-if="showBrand" :class="sectionClass">
      <h2 class="mb-3 text-base font-semibold text-highlighted">Brand</h2>
      <UInput
        v-if="brandCount > BRANDS_SHOWN"
        v-model="brandQuery"
        type="search"
        icon="i-lucide-search"
        placeholder="Cauta un brand"
        name="brandSearch"
        aria-label="Cauta un brand"
        autocomplete="off"
        color="neutral"
        class="mb-2 w-full"
      />
      <ul>
        <li v-for="brand in brands" :key="brand.slug">
          <UCheckbox
            :model-value="selectedBrands.includes(brand.slug)"
            :disabled="brand.count === 0 && !selectedBrands.includes(brand.slug)"
            :ui="{
              root: `${row} items-center`,
              wrapper: 'ms-2.5 flex-1',
              label: `flex w-full items-center justify-between gap-3 font-normal text-default ${inPanel ? 'text-base' : 'text-sm'}`
            }"
            @update:model-value="(on) => toggleBrand(brand.slug, on)"
          >
            <template #label>
              <span translate="no">{{ brand.name }}</span>
              <span class="text-sm text-muted tabular-nums">{{ brand.count }}</span>
            </template>
          </UCheckbox>
        </li>
      </ul>
      <p v-if="brandQuery && !brands.length" class="py-2 text-sm text-muted">
        Niciun brand nu se potriveste.
      </p>
      <button
        v-if="!brandQuery && brandCount > BRANDS_SHOWN"
        type="button"
        class="mt-1 flex min-h-9 items-center gap-1 text-sm text-primary hover:underline"
        :aria-expanded="allBrands"
        @click="allBrands = !allBrands"
      >
        {{ allBrands ? 'Arata mai putine' : `Arata toate (${brandCount})` }}
        <UIcon name="i-lucide-chevron-down" class="size-4" :class="allBrands ? 'rotate-180' : ''" />
      </button>
    </section>
  </div>
</template>
