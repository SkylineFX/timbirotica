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
const lastFocusedId = ref<number>()
const isDesktop = ref(false)
const picked = computed(() =>
  isDesktop.value ? categories.value.find((c) => c.id === pickedId.value) : undefined
)
const activeCategoryId = computed(
  () => categories.value.find((c) => c.id === lastFocusedId.value)?.id ?? categories.value[0]?.id
)

// The banner moves by itself only for visitors who haven't asked their device
// for less motion. Off until that is known: the carousel loads its autoplay
// plugin late, so stopping it on mount would come too early.
const AUTOPLAY = {
  delay: 10000,
  stopOnMouseEnter: true,
  stopOnFocusIn: true,
  stopOnInteraction: false
}
const autoplayAllowed = ref(false)

const headerHeight = useState('header-height', () => 0)
const homeCategoriesVisible = useState('home-categories-visible', () => true)

const rootEl = useTemplateRef('rootEl')
const categoriesNav = useTemplateRef<HTMLElement>('categoriesNav')
const panelEl = useTemplateRef('panelEl')
const carouselWrap = useTemplateRef<HTMLElement>('carouselWrap')
const carousel = useTemplateRef('carousel')

let suppressNextFocusPick = false
let openedByFocus = false
let desktopQuery: MediaQueryList | null = null
let motionQuery: MediaQueryList | null = null

function pick(id: number, fromFocus = false) {
  if (!isDesktop.value) return
  const active = document.activeElement
  if (active instanceof HTMLElement && carouselWrap.value?.contains(active)) active.blur()
  pickedId.value = id
  openedByFocus = fromFocus
}

function clearPick() {
  pickedId.value = undefined
  openedByFocus = false
}

function focusCategoryEl(id: number) {
  document.getElementById(`home-category-${id}`)?.focus()
}

function onCategoryFocus(id: number) {
  lastFocusedId.value = id
  if (suppressNextFocusPick) {
    suppressNextFocusPick = false
    return
  }
  pick(id, true)
}

function movePick(step: number) {
  const list = categories.value
  if (!list.length) return
  const active = document.activeElement
  const focusedIndex =
    active instanceof Element ? list.findIndex((c) => `home-category-${c.id}` === active.id) : -1
  const fallbackIndex = list.findIndex((c) => c.id === (picked.value?.id ?? lastFocusedId.value))
  const from = focusedIndex !== -1 ? focusedIndex : Math.max(fallbackIndex, 0)
  const next = list[Math.min(Math.max(from + step, 0), list.length - 1)]
  if (!next) return
  lastFocusedId.value = next.id
  pick(next.id, true)
  focusCategoryEl(next.id)
}

function focusPanel(id?: number) {
  if (id !== undefined) pick(id, true)
  nextTick(() => {
    panelEl.value?.querySelector<HTMLElement>('a')?.focus()
  })
}

function focusActiveCategory() {
  const returnId = picked.value?.id ?? lastFocusedId.value
  if (returnId === undefined) return
  focusCategoryEl(returnId)
}

function closeFromEscape() {
  const returnId = picked.value?.id
  clearPick()
  if (returnId === undefined) return
  const active = document.activeElement
  if (active instanceof Node && panelEl.value?.contains(active)) {
    suppressNextFocusPick = true
    focusCategoryEl(returnId)
    suppressNextFocusPick = false
  }
}

function onMouseLeave() {
  const active = document.activeElement
  if (active instanceof Node && panelEl.value?.contains(active)) return
  if (openedByFocus && active instanceof Node && categoriesNav.value?.contains(active)) return
  clearPick()
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && !rootEl.value?.contains(next)) clearPick()
}

function onOutsidePointerDown(event: PointerEvent) {
  const target = event.target
  if (target instanceof Node && !rootEl.value?.contains(target)) clearPick()
}

function onDocumentEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  if (event.target instanceof Node && rootEl.value?.contains(event.target)) return
  clearPick()
}

function syncAutoplay() {
  const autoplay = carousel.value?.emblaApi?.plugins()?.autoplay
  if (!autoplay) return
  if (picked.value) autoplay.stop()
  else autoplay.play()
}

watch(picked, (value) => {
  syncAutoplay()
  if (!import.meta.client) return
  if (value) {
    document.addEventListener('pointerdown', onOutsidePointerDown)
    document.addEventListener('keydown', onDocumentEscape)
  } else {
    document.removeEventListener('pointerdown', onOutsidePointerDown)
    document.removeEventListener('keydown', onDocumentEscape)
  }
})

function onDesktopChange(event: MediaQueryListEvent) {
  isDesktop.value = event.matches
  if (!event.matches) clearPick()
}

function onMotionChange(event: MediaQueryListEvent) {
  autoplayAllowed.value = !event.matches
}

// Follow the device's reduced-motion setting, and keep the subcategories
// overlay + inert state strictly desktop-only.
onMounted(() => {
  desktopQuery = window.matchMedia('(min-width: 1024px)')
  isDesktop.value = desktopQuery.matches
  desktopQuery.addEventListener('change', onDesktopChange)

  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  autoplayAllowed.value = !motionQuery.matches
  motionQuery.addEventListener('change', onMotionChange)
})

// Report when the docked category column scrolls out of view beneath the
// sticky header so Header.vue can re-enable its "Toate categoriile" toggle.
watch(
  [categoriesNav, headerHeight],
  ([el, offset], _, onCleanup) => {
    if (!el || typeof IntersectionObserver === 'undefined') return
    const margin =
      offset || Math.round(document.querySelector('header')?.getBoundingClientRect().height ?? 0)
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)
        if (!entry || entry.boundingClientRect.height === 0) return
        const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.bottom <= margin + 1
        homeCategoriesVisible.value = !scrolledPast
      },
      { rootMargin: `-${margin}px 0px 0px 0px` }
    )
    observer.observe(el)
    onCleanup(() => {
      observer.disconnect()
    })
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  homeCategoriesVisible.value = true
  document.removeEventListener('pointerdown', onOutsidePointerDown)
  document.removeEventListener('keydown', onDocumentEscape)
  desktopQuery?.removeEventListener('change', onDesktopChange)
  motionQuery?.removeEventListener('change', onMotionChange)
})

const arrowButton = {
  color: 'neutral' as const,
  variant: 'outline' as const,
  class: 'size-11 justify-center border-default bg-white/95 hover:bg-white'
}
</script>

<template>
  <section aria-label="Categorii si oferte" class="border-b border-default bg-white">
    <UContainer class="max-w-7xl max-lg:px-0">
      <div
        ref="rootEl"
        class="relative flex flex-col overflow-hidden bg-white lg:flex-row"
        @mouseleave="onMouseLeave"
        @keydown.escape="closeFromEscape"
        @focusout="onFocusOut"
      >
        <!-- Always-open desktop category column, matching Header.vue's mega-menu -->
        <nav
          id="home-categories"
          ref="categoriesNav"
          aria-label="Toate categoriile"
          class="relative z-20 hidden w-80 shrink-0 border-r border-default bg-page py-2 lg:block"
        >
          <ul
            @keydown.down.prevent="movePick(1)"
            @keydown.up.prevent="movePick(-1)"
            @keydown.home.prevent="movePick(-categories.length)"
            @keydown.end.prevent="movePick(categories.length)"
          >
            <li v-for="cat in categories" :key="cat.id">
              <NuxtLink
                :id="`home-category-${cat.id}`"
                :to="cat.to"
                :tabindex="cat.id === activeCategoryId ? 0 : -1"
                :aria-expanded="cat.id === picked?.id"
                :aria-controls="cat.id === picked?.id ? 'home-subcategories' : undefined"
                class="relative flex h-9 w-full items-center justify-between px-4 text-left text-sm text-highlighted transition-colors"
                :class="
                  cat.id === picked?.id
                    ? 'bg-white font-semibold shadow-[inset_3px_0_0_var(--color-brand-500)]'
                    : 'hover:bg-elevated'
                "
                @mouseenter="pick(cat.id)"
                @focus="onCategoryFocus(cat.id)"
                @keydown.right.prevent="focusPanel(cat.id)"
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

        <!-- Subcategories panel: placed right after #home-categories in DOM order so
           Tab steps directly from the active category into its subcategories,
           while overlaying flush on top of the banner carousel. Animates in from
           the left on first open; stays instant when switching categories. -->
        <Transition name="subcat-panel">
          <div
            v-if="picked"
            id="home-subcategories"
            ref="panelEl"
            role="region"
            aria-labelledby="home-subcategories-title"
            class="hidden overflow-y-auto bg-white px-8 py-6 lg:absolute lg:inset-y-0 lg:right-0 lg:left-80 lg:z-10 lg:block"
            @keydown.left.prevent="focusActiveCategory"
          >
            <div
              class="mb-5 flex items-baseline justify-between gap-4 border-b border-default pb-3"
            >
              <h2 id="home-subcategories-title" class="text-2xl font-semibold text-highlighted">
                {{ picked.label }}
              </h2>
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
        </Transition>

        <!-- Banner carousel (inert + hidden from assistive tech while subcategories cover it) -->
        <div
          ref="carouselWrap"
          class="relative min-w-0 flex-1 overflow-hidden bg-white"
          :inert="Boolean(picked)"
          :aria-hidden="picked ? 'true' : undefined"
        >
          <UCarousel
            ref="carousel"
            v-slot="{ item, index }"
            :items="HOME_BANNERS"
            :autoplay="autoplayAllowed ? AUTOPLAY : false"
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
              dots: 'bottom-2.5 inset-x-auto left-1/2 -translate-x-1/2 gap-2 rounded-full bg-white/65 px-2.5 py-1.5 backdrop-blur-xs empty:hidden',
              dot: 'size-1.5 bg-paper-900/30 after:-inset-1 data-[state=active]:bg-paper-900'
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
        </div>
      </div>
    </UContainer>
  </section>
</template>

<style scoped>
/* Emerges from behind #home-categories on first hover/focus; switching between
   categories while open updates in place with no repeat animation. */
.subcat-panel-enter-active {
  transition:
    transform 180ms var(--motion-ease-out),
    opacity 160ms var(--motion-ease-out);
}
.subcat-panel-leave-active {
  transition:
    transform 130ms var(--motion-ease-out),
    opacity 120ms var(--motion-ease-out);
}
.subcat-panel-enter-from {
  opacity: 0;
  transform: translateX(-16px);
}
.subcat-panel-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}

@media (prefers-reduced-motion: reduce) {
  .subcat-panel-enter-from,
  .subcat-panel-leave-to {
    transform: none;
  }
}
</style>
