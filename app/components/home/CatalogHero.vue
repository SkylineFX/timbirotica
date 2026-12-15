<script setup lang="ts">
// Docked "Toate categoriile" list + promotional banner carousel. On desktop,
// sits flush under the header bar with the 17-category column always open on
// the left; hovering or focusing a category overlays its subcategories flush
// over the banner carousel, matching Header.vue's mega-menu. On phones, shows
// the banner carousel full width.
import type { CategoryNode } from '~~/shared/utils/categoryTree'
import { HOME_BANNERS } from '~/utils/homeContent'

const { data: categoryTree } = await useCategoryTree()
const categories = computed<CategoryNode[]>(() => categoryTree.value ?? [])

const pickedId = ref<number>()
const picked = computed(() => categories.value.find((c) => c.id === pickedId.value))
const reducedMotion = ref(false)

const rootEl = useTemplateRef('rootEl')
const panelEl = useTemplateRef('panelEl')
const carousel = useTemplateRef('carousel')

function pick(id: number) {
  pickedId.value = id
}

function clearPick() {
  pickedId.value = undefined
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && !rootEl.value?.contains(next)) clearPick()
}

function focusPanel() {
  nextTick(() => {
    panelEl.value?.querySelector<HTMLElement>('a')?.focus()
  })
}

function syncAutoplay() {
  const autoplay = carousel.value?.emblaApi?.plugins()?.autoplay
  if (!autoplay) return
  if (reducedMotion.value || picked.value) autoplay.stop()
  else autoplay.play()
}

watch(picked, syncAutoplay)

// Honour prefers-reduced-motion: stop autoplay if the visitor asked for less motion.
onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reducedMotion.value = true
    nextTick(syncAutoplay)
  }
})

const arrowButton = {
  color: 'neutral' as const,
  variant: 'outline' as const,
  class: 'size-11 justify-center border-default bg-white/95 hover:bg-white'
}
</script>

<template>
  <UContainer class="mt-4 max-w-7xl lg:mt-0">
    <div
      ref="rootEl"
      class="relative flex flex-col overflow-hidden rounded-sm border border-default bg-white lg:flex-row lg:rounded-none lg:rounded-b-sm lg:border-t-0"
      @mouseleave="clearPick"
      @keydown.escape="clearPick"
      @focusout="onFocusOut"
    >
      <!-- Always-open desktop category column, matching Header.vue's mega-menu -->
      <nav
        id="home-categories"
        aria-label="Toate categoriile"
        class="hidden w-80 shrink-0 border-r border-default bg-white py-2 lg:block"
      >
        <ul>
          <li v-for="cat in categories" :key="cat.id">
            <NuxtLink
              :to="cat.to"
              class="relative flex h-9 w-full items-center justify-between px-4 text-left text-sm text-highlighted transition-colors"
              :class="
                cat.id === picked?.id
                  ? 'bg-elevated font-semibold shadow-[inset_3px_0_0_var(--color-brand-500)]'
                  : 'hover:bg-elevated'
              "
              @mouseenter="pick(cat.id)"
              @focus="pick(cat.id)"
              @keydown.right.prevent="focusPanel"
            >
              <span>{{ cat.label }}</span>
              <UIcon
                name="i-lucide-chevron-right"
                class="size-4 shrink-0 text-muted"
                aria-hidden="true"
              />
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <!-- Banner carousel with flush subcategories overlay on category hover -->
      <div class="relative min-w-0 flex-1 overflow-hidden bg-white">
        <UCarousel
          ref="carousel"
          v-slot="{ item, index }"
          :items="HOME_BANNERS"
          :autoplay="{
            delay: 10000,
            stopOnMouseEnter: true,
            stopOnFocusIn: true,
            stopOnInteraction: false
          }"
          loop
          dots
          arrows
          :prev="arrowButton"
          :next="arrowButton"
          prev-icon="i-lucide-arrow-left"
          next-icon="i-lucide-arrow-right"
          class="h-full w-full lg:absolute lg:inset-0"
          :ui="{
            viewport: 'h-full',
            container: 'ms-0 h-full items-stretch',
            item: 'ps-0 h-full',
            arrows: 'max-sm:hidden',
            prev: 'start-4 sm:start-4',
            next: 'end-4 sm:end-4',
            dots: 'bottom-3 inset-x-auto left-1/2 -translate-x-1/2 gap-4 rounded-full bg-white/70 px-3 py-2 backdrop-blur-xs',
            dot: 'size-2 bg-paper-500/40 after:-inset-2 data-[state=active]:bg-paper-700'
          }"
        >
          <NuxtLink :to="item.to" class="block h-full w-full">
            <img
              :src="item.image"
              :alt="item.alt"
              :width="item.width"
              :height="item.height"
              :loading="index === 0 ? 'eager' : 'lazy'"
              :fetchpriority="index === 0 ? 'high' : undefined"
              class="aspect-50/33 h-full w-full object-cover lg:aspect-auto"
            />
          </NuxtLink>
        </UCarousel>

        <!-- Subcategories panel: overlays flush on top of the banner carousel -->
        <div
          v-if="picked"
          id="home-subcategories"
          ref="panelEl"
          class="absolute inset-0 z-10 hidden overflow-y-auto bg-white px-8 py-6 lg:block"
        >
          <div class="mb-5 flex items-baseline justify-between gap-4 border-b border-default pb-3">
            <h2 class="text-2xl font-semibold text-highlighted">{{ picked.label }}</h2>
            <NuxtLink
              :to="picked.to"
              class="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              Toate produsele
              <UIcon name="i-lucide-arrow-right" class="size-4" aria-hidden="true" />
            </NuxtLink>
          </div>
          <ul class="columns-3 gap-8">
            <li v-for="sub in picked.children" :key="sub.id" class="break-inside-avoid">
              <NuxtLink
                :to="sub.to"
                class="block py-1.5 text-default hover:text-primary hover:underline"
              >
                {{ sub.label }}
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </UContainer>
</template>
