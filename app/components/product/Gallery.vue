<script setup lang="ts">
// The product page's photos: one large photo on white, with subtle hover arrows
// and horizontal thumbnails on computers, subtle dots below on phones (where it
// swipes), and a fullscreen click-to-zoom lightbox. The first photo loads at
// once, as it is the page's largest image. The corner slot puts a button over
// the photo's top right corner (the favourites heart).
const props = defineProps<{ images: string[]; name: string }>()

const carousel = useTemplateRef('carousel')
const zoomCarousel = useTemplateRef('zoomCarousel')
const active = ref(0)
const zoomOpen = ref(false)
const zoomIndex = ref(0)
// The photo the zoom window opens on. Not zoomIndex: UCarousel starts again
// whenever its start index changes, which cuts the slide to the next photo.
const zoomStart = ref(0)
const many = computed(() => props.images.length > 1)

// A function, not an inline handler with two statements: without
// semicolons (the repo's Prettier style) Vue can't parse those.
const show = (index: number) => {
  carousel.value?.emblaApi?.scrollTo(index)
  active.value = index
}

let pointerStart = { x: 0, y: 0 }
const onPointerDown = (e: PointerEvent) => {
  pointerStart = { x: e.clientX, y: e.clientY }
}

const openZoom = (index: number, e: MouseEvent) => {
  // Ignore drags from swiping the carousel; keyboard activations have detail === 0.
  if (e.detail !== 0 && Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y) > 8) {
    return
  }
  zoomStart.value = index
  zoomIndex.value = index
  zoomOpen.value = true
}

const showZoom = (index: number) => {
  zoomCarousel.value?.emblaApi?.scrollTo(index)
  zoomIndex.value = index
}

const zoomStep = (delta: number) => {
  if (!many.value) return
  const next = (zoomIndex.value + delta + props.images.length) % props.images.length
  showZoom(next)
}

watch(zoomOpen, (open, _, onCleanup) => {
  if (!open) {
    if (zoomIndex.value !== active.value) show(zoomIndex.value)
    return
  }
  const onKeydown = (e: KeyboardEvent) => {
    // With the focus inside the carousel, UCarousel has already moved the photo.
    if (e.defaultPrevented) return
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      zoomStep(-1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      zoomStep(1)
    }
  }
  window.addEventListener('keydown', onKeydown)
  onCleanup(() => window.removeEventListener('keydown', onKeydown))
})

// Reset slide index if navigating directly to another product that reuses this instance.
watch(
  () => props.images,
  () => {
    active.value = 0
    zoomIndex.value = 0
    zoomOpen.value = false
    carousel.value?.emblaApi?.scrollTo(0, true)
  }
)

const arrowButton = {
  color: 'neutral' as const,
  variant: 'outline' as const,
  class:
    'size-11 justify-center rounded-full border-default bg-white/90 shadow-xs backdrop-blur-xs transition-opacity hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100'
}
</script>

<template>
  <div>
    <div class="group relative">
      <UCarousel
        v-if="images.length"
        ref="carousel"
        v-slot="{ item, index }"
        :items="images"
        :loop="many"
        :arrows="many"
        :dots="many"
        prev-icon="i-lucide-chevron-left"
        next-icon="i-lucide-chevron-right"
        :prev="arrowButton"
        :next="arrowButton"
        :ui="{
          viewport: 'rounded-sm border border-default bg-white',
          container: 'ms-0',
          item: 'ps-0',
          arrows: 'hidden lg:block',
          prev: 'start-3 sm:start-3',
          next: 'end-3 sm:end-3',
          dots: 'relative inset-auto bottom-auto mt-3 gap-2.5 lg:hidden',
          dot: 'size-1.5 bg-paper-300 after:-inset-1.5 data-[state=active]:bg-paper-900'
        }"
        @select="active = $event"
      >
        <button
          type="button"
          class="relative block w-full cursor-zoom-in p-4 focus-visible:outline-offset-[-2px] sm:p-6"
          :aria-label="`Mareste fotografia ${index + 1} din ${images.length}`"
          @pointerdown="onPointerDown"
          @click="openZoom(index, $event)"
        >
          <ProductImage
            :src="item"
            :alt="index === 0 ? name : `${name}, fotografia ${index + 1}`"
            :loading="index === 0 ? 'eager' : 'lazy'"
            :fetchpriority="index === 0 ? 'high' : undefined"
            icon-class="h-16 w-16 text-dimmed"
            class="pointer-events-none mx-auto block aspect-square w-full max-w-[34rem] object-contain select-none"
            draggable="false"
          />
          <span
            class="pointer-events-none absolute right-3 bottom-3 flex size-8 items-center justify-center rounded-full border border-default bg-white/90 text-muted backdrop-blur-xs transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
            aria-hidden="true"
          >
            <UIcon name="i-lucide-zoom-in" class="size-4" />
          </span>
        </button>
      </UCarousel>
      <div v-else class="rounded-sm border border-default bg-white p-4 sm:p-6">
        <ProductImage
          icon-class="h-16 w-16 text-dimmed"
          class="mx-auto aspect-square w-full max-w-[34rem]"
          alt="Produsul nu are fotografii"
        />
      </div>
      <!-- A button over the photo's top right corner (the favourites heart) -->
      <div class="absolute top-2 right-2 z-10">
        <slot name="corner" />
      </div>
    </div>

    <div v-if="many" class="mt-3 hidden flex-wrap gap-2 lg:flex">
      <button
        v-for="(src, index) in images"
        :key="src"
        type="button"
        class="size-16 shrink-0 rounded-sm border bg-white p-1.5 transition-colors"
        :class="
          active === index
            ? 'border-paper-900 ring-1 ring-paper-900 ring-inset'
            : 'border-default hover:border-accented'
        "
        :aria-label="`Fotografia ${index + 1} din ${images.length}`"
        :aria-current="active === index ? 'true' : undefined"
        @click="show(index)"
      >
        <!-- Lazy: the thumbnails are hidden on phones, which would otherwise
             download every photo at once. -->
        <ProductImage :src="src" alt="" loading="lazy" class="h-full w-full object-contain" />
      </button>
    </div>

    <!-- Fullscreen click-to-zoom lightbox -->
    <UModal
      v-model:open="zoomOpen"
      fullscreen
      :title="name"
      :description="`Fotografia ${zoomIndex + 1} din ${images.length}`"
      :ui="{
        content: 'bg-white',
        header: 'min-h-14 border-b border-default px-4 py-2 sm:px-6',
        wrapper: 'min-w-0 flex-1 pr-12',
        title: 'truncate text-sm font-medium text-highlighted sm:text-base',
        description: 'sr-only',
        close: 'top-1.5 end-2.5',
        body: 'flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden p-4 sm:p-8'
      }"
    >
      <template #body>
        <div class="flex h-full w-full max-w-5xl flex-col items-center justify-center gap-4">
          <div class="relative flex min-h-0 w-full flex-1 items-center justify-center">
            <UCarousel
              v-if="zoomOpen && images.length"
              ref="zoomCarousel"
              v-slot="{ item, index }"
              :items="images"
              :start-index="zoomStart"
              :loop="many"
              :arrows="many"
              prev-icon="i-lucide-chevron-left"
              next-icon="i-lucide-chevron-right"
              :prev="{
                color: 'neutral',
                variant: 'outline',
                class: 'size-11 justify-center rounded-full border-default bg-white/90 shadow-xs'
              }"
              :next="{
                color: 'neutral',
                variant: 'outline',
                class: 'size-11 justify-center rounded-full border-default bg-white/90 shadow-xs'
              }"
              class="w-full"
              :ui="{
                container: 'ms-0 items-center',
                item: 'ps-0 flex items-center justify-center',
                arrows: 'hidden sm:block',
                prev: 'start-0 sm:start-2',
                next: 'end-0 sm:end-2'
              }"
              @select="zoomIndex = $event"
            >
              <ProductImage
                :src="item"
                :alt="index === 0 ? name : `${name}, fotografia ${index + 1}`"
                icon-class="h-20 w-20 text-dimmed"
                class="pointer-events-none mx-auto max-h-[calc(100dvh-13rem)] w-auto max-w-full object-contain select-none"
                draggable="false"
              />
            </UCarousel>
          </div>

          <div v-if="many" class="flex shrink-0 flex-col items-center gap-3">
            <p class="text-xs font-medium text-muted tabular-nums">
              {{ zoomIndex + 1 }} / {{ images.length }}
            </p>
            <div class="flex max-w-full flex-wrap justify-center gap-2">
              <button
                v-for="(src, index) in images"
                :key="src"
                type="button"
                class="size-12 shrink-0 rounded-sm border bg-white p-1 transition-colors sm:size-14"
                :class="
                  zoomIndex === index
                    ? 'border-paper-900 ring-1 ring-paper-900 ring-inset'
                    : 'border-default hover:border-accented'
                "
                :aria-label="`Fotografia ${index + 1} din ${images.length}`"
                :aria-current="zoomIndex === index ? 'true' : undefined"
                @click="showZoom(index)"
              >
                <ProductImage
                  :src="src"
                  alt=""
                  loading="lazy"
                  class="h-full w-full object-contain"
                />
              </button>
            </div>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
