<script setup lang="ts">
import type { EmblaCarouselType } from 'embla-carousel'
import type { InternalApi } from 'nitropack/types'
import { productPage } from '~/utils/productPage'

// A titled row of product cards that slides: 2 on phones, 3 on tablets, 5 on
// computers. Supports pointer drag and trackpad/wheel horizontal gestures with
// snap points, and uses the title row's bottom border as a live scroll progress
// bar whenever the row overflows. Used by CategoryCarousel and RecentlyViewed.
type ListedProduct = InternalApi['/api/products']['get']['products'][number]

const props = defineProps<{ title: string; products: ListedProduct[] }>()

const carousel = useTemplateRef('carousel')
const hasOverflow = ref(false)
const scrollProgress = ref(0)
const thumbRatio = ref(1)

const syncProgress = (api?: EmblaCarouselType) => {
  const instance = api ?? carousel.value?.emblaApi
  if (!instance) return
  const canScroll = instance.canScrollPrev() || instance.canScrollNext()
  hasOverflow.value = canScroll
  if (!canScroll) {
    scrollProgress.value = 0
    thumbRatio.value = 1
    return
  }
  const viewportWidth = instance.rootNode().clientWidth
  const trackWidth = instance.containerNode().scrollWidth
  thumbRatio.value =
    trackWidth > viewportWidth && viewportWidth > 0
      ? Math.min(Math.max(viewportWidth / trackWidth, 0.12), 0.9)
      : 1
  scrollProgress.value = Math.min(Math.max(instance.scrollProgress(), 0), 1)
}

watch(
  () => carousel.value?.emblaApi,
  (api, _, onCleanup) => {
    if (!api) return
    const update = () => syncProgress(api)
    update()
    api.on('scroll', update)
    api.on('select', update)
    api.on('reInit', update)
    api.on('resize', update)
    onCleanup(() => {
      api.off('scroll', update)
      api.off('select', update)
      api.off('reInit', update)
      api.off('resize', update)
    })
  },
  { immediate: true }
)

watch(
  () => props.products.length,
  () => {
    nextTick(() => syncProgress())
  }
)

const thumbStyle = computed(() => {
  const ratio = thumbRatio.value
  const travel = ratio < 1 ? ((1 - ratio) / ratio) * 100 : 0
  return {
    width: `${ratio * 100}%`,
    transform: `translate3d(${scrollProgress.value * travel}%, 0, 0)`
  }
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <div
      v-if="title"
      class="relative flex items-center justify-between gap-3 border-b border-default pb-1 sm:items-baseline sm:justify-start sm:gap-1"
    >
      <!-- h2: on the product page it follows "Descriere", on the home page the h1 -->
      <h2 class="text-xl font-bold text-highlighted lg:text-2xl">{{ title }}</h2>
      <slot name="action" />
      <div
        v-if="hasOverflow"
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 overflow-hidden"
      >
        <div class="h-full rounded-full bg-paper-900 will-change-transform" :style="thumbStyle" />
      </div>
    </div>
    <UCarousel
      ref="carousel"
      v-slot="{ item }"
      :items="products"
      align="start"
      skip-snaps
      wheel-gestures
      :ui="{
        viewport: '-m-1 p-1 overscroll-x-contain',
        // Every slide as tall as the row, so the cards' prices line up.
        container: '-ml-2 items-stretch',
        item: 'basis-1/2 sm:basis-1/3 lg:basis-1/5 pl-2',
        arrows: 'hidden sm:flex absolute right-4 sm:right-8.75 -top-8.75 items-center z-10'
      }"
      arrows
      prev-icon="i-lucide-chevron-left"
      next-icon="i-lucide-chevron-right"
      :prev="{ color: 'neutral', variant: 'link', size: 'xl' }"
      :next="{ color: 'neutral', variant: 'link', size: 'xl' }"
    >
      <ProductCard :key="item.id" :to="productPage(item)" :product="item" class="w-full" />
    </UCarousel>
  </div>
</template>
