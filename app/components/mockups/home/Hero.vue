<script setup lang="ts">
// The hero slideshow (section 8 mockup D): the shop's own slides on the raised
// grey, one large photo and two small ones; no autoplay; arrows and dots sit
// under the text, swipe on a phone.
import { SLIDES } from '~/utils/mockupHome'

const control = { color: 'neutral' as const, variant: 'outline' as const }
</script>

<template>
  <UCarousel
    v-slot="{ item, index }"
    :items="SLIDES"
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
      next: 'top-auto bottom-6 translate-y-0 start-[11.25rem] end-auto sm:start-[12.25rem] sm:end-auto lg:start-[13.25rem]',
      dots: 'inset-x-auto start-6 bottom-6 h-11 justify-start sm:start-10 lg:start-12'
    }"
  >
    <div class="grid min-h-full grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div
        class="flex flex-col justify-center gap-3 px-6 pt-8 pb-2 sm:px-10 lg:py-14 lg:pb-24 lg:pl-12"
      >
        <p class="text-3xl font-bold text-balance text-highlighted lg:text-4xl">
          {{ item.title }}
        </p>
        <p class="max-w-md text-pretty text-muted">
          {{ item.text }}
        </p>
        <UButton :to="item.to" size="lg" class="mt-2 self-start">{{ item.action }}</UButton>
        <span class="sr-only">Slide {{ index + 1 }} din {{ SLIDES.length }}</span>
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
          <img :src="photo.src" :alt="photo.alt" class="max-h-full max-w-full object-contain" />
        </div>
      </div>
    </div>
  </UCarousel>
</template>
