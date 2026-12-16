<script setup lang="ts">
// Featured category slideshow on the raised surface, just before Producatori.
// No autoplay; arrows and dots sit under the text, swipe on a phone.
import { HOME_PROMO_SLIDES } from '~/utils/homeContent'

const control = {
  color: 'neutral' as const,
  variant: 'outline' as const,
  class: 'size-11 justify-center bg-white hover:bg-elevated'
}
</script>

<template>
  <section aria-label="Categorii recomandate">
    <UCarousel
      v-slot="{ item, index }"
      :items="HOME_PROMO_SLIDES"
      loop
      dots
      arrows
      :prev="control"
      :next="control"
      prev-icon="i-lucide-arrow-left"
      next-icon="i-lucide-arrow-right"
      class="w-full min-w-0 overflow-hidden rounded-sm bg-elevated"
      :ui="{
        container: 'ms-0',
        item: 'ps-0',
        arrows: 'max-sm:hidden',
        prev: 'top-auto bottom-6 translate-y-0 start-[8.5rem] sm:start-[9.5rem] lg:start-[10.5rem]',
        next: 'top-auto bottom-6 translate-y-0 start-[11.75rem] end-auto sm:start-[12.75rem] sm:end-auto lg:start-[13.75rem]',
        dots: 'inset-x-auto start-6 bottom-6 h-11 justify-start gap-2.5 sm:start-10 lg:start-12',
        dot: 'size-1.5 bg-paper-400/70 after:-inset-1.5 data-[state=active]:bg-paper-700'
      }"
    >
      <div class="grid min-h-full grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div
          class="flex flex-col justify-center gap-3 px-6 pt-8 pb-2 sm:px-10 lg:py-14 lg:pb-24 lg:pl-12"
        >
          <p class="text-3xl font-bold text-balance text-highlighted lg:text-4xl">
            {{ item.title }}
          </p>
          <p class="max-w-md text-pretty text-toned">
            {{ item.text }}
          </p>
          <UButton :to="item.to" size="lg" class="mt-2 min-h-11 self-start">{{
            item.action
          }}</UButton>
          <span class="sr-only">Slide {{ index + 1 }} din {{ HOME_PROMO_SLIDES.length }}</span>
        </div>
        <div
          class="grid grid-cols-3 items-center gap-2 px-6 pt-4 pb-20 sm:gap-3 sm:px-10 lg:h-[24rem] lg:grid-cols-[2fr_1fr] lg:grid-rows-2 lg:p-10"
        >
          <div
            v-for="(photo, photoIndex) in item.photos"
            :key="photo.src"
            class="flex aspect-square items-center justify-center rounded-sm bg-white p-2 sm:p-4 lg:aspect-auto lg:h-full"
            :class="photoIndex === 0 ? 'lg:row-span-2 lg:p-8' : ''"
          >
            <img
              :src="photo.src"
              :alt="photo.alt"
              width="400"
              height="400"
              loading="lazy"
              class="max-h-full max-w-full object-contain"
            />
          </div>
        </div>
      </div>
    </UCarousel>
  </section>
</template>
