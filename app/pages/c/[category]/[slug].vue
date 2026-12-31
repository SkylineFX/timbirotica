<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'
import { VAT_RATE } from '~~/shared/constants/company'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { findCategoryPath } from '~~/shared/utils/categoryTree'
import { formatAmount } from '~~/shared/utils/format'
import { fromBani, toBani } from '~~/shared/utils/money'
import { absoluteUrl, canonicalUrl, jsonLd, productStructuredData } from '~~/shared/utils/seo'
import { productPage } from '~/utils/productPage'

const route = useRoute()
const slug = route.params.slug as string

const { data: product, error } = await useFetch(`/api/products/${slug}`)

if (!product.value) {
  // Fatal, so in-app navigation shows the error page too, not an empty page.
  // Only a missing product is a 404. A failed request (the database down)
  // keeps its status, so search engines retry the page instead of dropping it.
  throw createError(
    error.value && error.value.statusCode !== 404
      ? { statusCode: error.value.statusCode ?? 500, fatal: true }
      : { statusCode: 404, message: 'Produsul nu a fost gasit.', fatal: true }
  )
}

// A product has one address, /c/<its category>/<slug>, the one the links and
// the sitemap use. Any other category in the path moves there for good (301).
const productCategory = product.value.category?.slug ?? 'toate'
const isWrongCategory = route.params.category !== productCategory
if (isWrongCategory) {
  const productAddress = { ...productPage(product.value), query: route.query, hash: route.hash }
  // The server answers with the redirect. In the browser it isn't awaited: the
  // rest of this setup reads the product, which is gone once the navigation
  // has replaced this page.
  if (import.meta.server) await navigateTo(productAddress, { redirectCode: 301 })
  else navigateTo(productAddress, { replace: true })
}

const config = useRuntimeConfig()
const truncate = (s: string | undefined | null, n = 155) =>
  s ? (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s) : undefined

const pageTitle = product.value.category?.name
  ? `${product.value.category.name} / ${product.value.name}`
  : product.value.name
const pageDescription = truncate(product.value.description)
const productImage = product.value.images?.[0]
const absoluteImage = productImage ? absoluteUrl(config.public.siteUrl, productImage) : undefined

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
  ogType: 'website',
  ogImage: absoluteImage,
  twitterCard: absoluteImage ? 'summary_large_image' : 'summary',
  twitterTitle: pageTitle,
  twitterDescription: pageDescription,
  twitterImage: absoluteImage
})

// Product data for search results: name, photos, brand, price and stock.
useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLd(
        productStructuredData(product.value, {
          url: canonicalUrl(config.public.siteUrl, `/c/${productCategory}/${product.value.slug}`),
          siteUrl: config.public.siteUrl
        })
      )
    }
  ]
})

// The category's own path, parents first. The category is the way back, not
// the current page, so none of it is styled as current.
const { data: categoryTree } = await useCategoryTree()
const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: 'Acasa', to: { name: 'index' } },
  ...findCategoryPath(
    categoryTree.value ?? [],
    (node) => node.to === `/c/${product.value?.category?.slug}`
  ).map((node) => ({ label: node.label, to: node.to, active: false }))
])

const lei = (amount: number) => `${formatAmount(amount)}\u00a0lei`
const price = computed(() => product.value?.price ?? 0)
const netPrice = computed(() => fromBani(Math.round(toBani(price.value) / (1 + VAT_RATE / 100))))
const available = computed(() => (product.value?.stock ?? 0) > 0)

const quantity = ref(1)
const { addToCart } = useCart()

// The button's own loading state, as on the product cards: a click before this
// button's add resolves is ignored, and an add takes at least ADD_MIN_BUSY_MS
// (useCart), so a double click adds once. Adds from different buttons are sent
// one at a time by useCart. The phone bar's button shares it.
const adding = ref(false)
const add = async () => {
  if (adding.value || !product.value) return
  adding.value = true
  try {
    await addToCart(product.value, quantity.value)
  } finally {
    adding.value = false
  }
}

const { favorites, addToFavorites, removeFromFavorites } = useFavorites()
const isFavorite = computed(() => favorites.value.some((f) => f.productId === product.value?.id))

const toggleFavorite = async () => {
  const favorite = favorites.value.find((f) => f.productId === product.value?.id)
  if (favorite) await removeFromFavorites(favorite.id)
  else if (product.value) await addToFavorites(product.value)
}

// Room for the phone buy bar: under the footer, so the bar never covers it,
// and when the keyboard moves the focus, so a focused link isn't left under it.
useHead({
  htmlAttrs: { class: 'max-lg:scroll-pb-[calc(4.75rem+env(safe-area-inset-bottom))]' },
  bodyAttrs: { class: 'max-lg:pb-[calc(4.75rem+env(safe-area-inset-bottom))]' }
})

// Show the phone buy bar only after scrolling past the in-page buy box, so the
// first screen stays unobstructed and the price/button are never duplicated.
const buyBox = useTemplateRef<HTMLElement>('buyBox')
const showStickyBar = ref(false)
watch(buyBox, (el, _, onCleanup) => {
  if (!el || typeof IntersectionObserver === 'undefined') return
  const headerHeight = Math.round(
    document.querySelector('header')?.getBoundingClientRect().height ?? 0
  )
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry) return
      showStickyBar.value =
        !entry.isIntersecting && entry.boundingClientRect.bottom <= headerHeight + 1
    },
    { rootMargin: `-${headerHeight}px 0px 0px 0px` }
  )
  observer.observe(el)
  onCleanup(() => {
    observer.disconnect()
    showStickyBar.value = false
  })
})
</script>

<template>
  <UContainer v-if="product" class="pt-4 pb-6 lg:pt-6 lg:pb-12">
    <UBreadcrumb :items="breadcrumbs" class="mb-4 lg:mb-6" />

    <!-- One h1 for every screen size: above the photos on phones, beside them
         from lg up (the grid places it). -->
    <div
      class="flex flex-col lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12"
    >
      <ProductGallery
        :images="product.images ?? []"
        :name="product.name"
        class="order-2 mb-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mb-0"
      >
        <template #corner>
          <UButton
            icon="i-lucide-heart"
            :color="isFavorite ? 'primary' : 'neutral'"
            variant="ghost"
            :aria-label="isFavorite ? 'Sterge de la favorite' : 'Adauga la favorite'"
            class="size-11 justify-center rounded-full"
            :class="isFavorite ? 'bg-primary-50 text-primary' : 'bg-white/90 text-highlighted'"
            @click="toggleFavorite"
          />
        </template>
      </ProductGallery>

      <div class="order-1 mb-6 lg:col-start-2 lg:row-start-1 lg:mb-0">
        <NuxtLink
          v-if="product.brand"
          :to="{ name: 'brands-slug', params: { slug: product.brand.slug } }"
          class="text-sm font-semibold text-highlighted underline decoration-1 underline-offset-3 hover:decoration-2"
          translate="no"
          >{{ product.brand.name }}</NuxtLink
        >
        <h1
          class="mt-1 text-2xl leading-tight font-bold text-pretty break-words text-highlighted lg:text-3xl"
        >
          {{ product.name }}
        </h1>
        <p class="mt-2 text-sm text-muted">
          Cod: <span class="font-mono text-default" translate="no">{{ product.sku || '-' }}</span>
        </p>
      </div>

      <div class="order-3 lg:col-start-2 lg:row-start-2">
        <div ref="buyBox">
          <ProductBuy
            v-model:quantity="quantity"
            :price="lei(price)"
            :net-price="lei(netPrice)"
            :available="available"
            :adding="adding"
            :max="CART_MAX_QUANTITY"
            class="border-t border-default pt-6 lg:mt-6"
            @add="add"
          />
        </div>
        <ProductDelivery :price="price" :available="available" class="mt-8" />
      </div>
    </div>

    <!-- The description: under the top, at a readable line length. Delivery
         and returns are in the box beside the price, not repeated here. -->
    <section
      v-if="product.description"
      aria-labelledby="descriere"
      class="mt-12 border-t border-default pt-10"
    >
      <h2 id="descriere" class="text-2xl font-semibold text-highlighted">Descriere</h2>
      <p class="mt-4 max-w-[62ch] text-base leading-relaxed whitespace-pre-line text-default">
        {{ product.description }}
      </p>
    </section>

    <!-- Not while redirecting: the server renders the page before it sends the
         301, and the carousel would query the database for nothing. -->
    <div v-if="product.categoryId && !isWrongCategory" class="mt-12">
      <CategoryCarousel title="Produse similare" :category-id="product.categoryId" />
    </div>

    <!-- Products this browser opened before (localStorage), after the page loads -->
    <RecentlyViewed v-if="!isWrongCategory" :product-id="product.id" class="mt-12" />

    <!-- Phone buy bar: slides in once the shopper scrolls past the in-page buy box -->
    <Transition
      enter-active-class="transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="translate-y-full opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition-[transform,opacity] duration-150 ease-in motion-reduce:transition-none"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-full opacity-0"
    >
      <div
        v-if="showStickyBar"
        class="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-default bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <div class="min-w-0 flex-1">
          <p class="text-lg leading-tight font-bold text-highlighted tabular-nums">
            {{ lei(price) }}
          </p>
          <p class="flex items-center gap-1.5 text-xs text-default">
            <span
              class="size-2 rounded-full"
              :class="available ? 'bg-green-600' : 'bg-red-600'"
              aria-hidden="true"
            />
            {{ available ? 'Disponibil' : 'Indisponibil' }}
          </p>
        </div>
        <UButton
          size="xl"
          icon="i-lucide-shopping-cart"
          :loading="adding"
          :disabled="!available"
          class="h-12"
          @click="add"
          >Adauga in cos</UButton
        >
      </div>
    </Transition>
  </UContainer>
</template>
