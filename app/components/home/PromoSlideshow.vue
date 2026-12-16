<script setup lang="ts">
// Featured category slideshow on a white bordered card, just before Producatori.
// No autoplay; dots and round arrows sit in a clean bottom bar, swipe on phones,
// and every featured product photo links directly to its product page.
import { HOME_PROMO_SLIDES } from '~/utils/homeContent'

const carousel = useTemplateRef('carousel')
const active = ref(0)

const goTo = (index: number) => {
  carousel.value?.emblaApi?.scrollTo(index)
  active.value = index
}

const step = (delta: number) => {
  const api = carousel.value?.emblaApi
  if (!api) return
  if (delta < 0) api.scrollPrev()
  else api.scrollNext()
}
</script>

<template>
  <section
    aria-label="Categorii recomandate"
    class="overflow-hidden rounded-sm border border-default bg-white"
  >
    <UCarousel
      ref="carousel"
      v-slot="{ item, index }"
      :items="HOME_PROMO_SLIDES"
      loop
      class="w-full min-w-0"
      :ui="{
        container: 'ms-0 items-stretch',
        item: 'ps-0'
      }"
      @select="active = $event"
    >
      <div class="grid h-full grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div
          class="flex flex-col justify-center gap-3 px-6 pt-6 pb-2 sm:px-10 sm:pt-10 sm:pb-4 lg:p-12"
        >
          <p class="text-2xl font-bold text-balance text-highlighted sm:text-3xl lg:text-4xl">
            {{ item.title }}
          </p>
          <p class="max-w-md text-pretty text-toned">
            {{ item.text }}
          </p>
          <UButton
            :to="item.to"
            size="lg"
            :aria-label="`${item.action ?? 'Vezi mai multe'}: ${item.title}`"
            class="mt-2 min-h-11 self-start"
          >
            {{ item.action ?? 'Vezi mai multe' }}
          </UButton>
          <span class="sr-only">Slide {{ index + 1 }} din {{ HOME_PROMO_SLIDES.length }}</span>
        </div>

        <div
          class="grid grid-cols-3 gap-3 px-6 pt-3 pb-6 sm:gap-4 sm:px-10 sm:pt-4 sm:pb-8 lg:h-[22rem] lg:grid-cols-[3fr_2fr] lg:grid-rows-2 lg:gap-3 lg:py-5 lg:pr-10 lg:pl-2"
        >
          <NuxtLink
            v-for="(photo, photoIndex) in item.photos"
            :key="photo.src"
            :to="photo.to"
            :aria-label="photo.alt"
            class="group flex aspect-square w-full min-w-0 items-center justify-center overflow-hidden rounded-sm p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-3 lg:aspect-auto lg:h-full"
            :class="photoIndex === 0 ? 'lg:row-span-2 lg:p-7' : 'lg:p-1.5'"
          >
            <img
              :src="photo.src"
              :alt="photo.alt"
              width="400"
              height="400"
              loading="lazy"
              class="size-full object-contain transition-transform duration-200 group-hover:scale-[1.04]"
            />
          </NuxtLink>
        </div>
      </div>
    </UCarousel>

    <div
      class="flex items-center justify-between gap-4 border-t border-default bg-white px-6 py-2.5 sm:px-10 lg:px-12"
    >
      <div role="tablist" aria-label="Alege categoria" class="flex items-center gap-2.5">
        <button
          v-for="(slide, index) in HOME_PROMO_SLIDES"
          :key="slide.title"
          type="button"
          role="tab"
          :aria-selected="active === index"
          :aria-label="`Slide ${index + 1}: ${slide.title}`"
          class="relative size-1.5 rounded-full transition-colors after:absolute after:-inset-1.5"
          :class="active === index ? 'bg-paper-900' : 'bg-paper-300 hover:bg-paper-400'"
          @click="goTo(index)"
        />
      </div>

      <div class="flex items-center gap-2">
        <span class="mr-1 text-xs font-medium text-muted tabular-nums">
          {{ active + 1 }} / {{ HOME_PROMO_SLIDES.length }}
        </span>
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-chevron-left"
          aria-label="Categoria anterioara"
          class="size-9 justify-center rounded-full border-default bg-white hover:bg-page"
          @click="step(-1)"
        />
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-chevron-right"
          aria-label="Categoria urmatoare"
          class="size-9 justify-center rounded-full border-default bg-white hover:bg-page"
          @click="step(1)"
        />
      </div>
    </div>
  </section>
</template>
