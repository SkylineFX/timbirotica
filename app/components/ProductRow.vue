<script setup lang="ts">
import type { InternalApi } from 'nitropack/types'
import { productPage } from '~/utils/productPage'

// A titled row of product cards that slides: 2 on phones, 3 on tablets, 5 on
// computers. The action slot sits beside the title (a "Vezi tot" link, a
// "Sterge istoricul" button). Used by CategoryCarousel and RecentlyViewed.
type ListedProduct = InternalApi['/api/products']['get']['products'][number]

defineProps<{ title: string; products: ListedProduct[] }>()
</script>

<template>
  <div class="flex flex-col gap-4">
    <div
      v-if="title"
      class="flex items-center justify-between gap-3 border-b border-default pb-1 sm:items-baseline sm:justify-start sm:gap-1"
    >
      <!-- h2: on the product page it follows "Descriere", on the home page the h1 -->
      <h2 class="text-xl font-bold text-highlighted lg:text-2xl">{{ title }}</h2>
      <slot name="action" />
    </div>
    <UCarousel
      v-slot="{ item }"
      :items="products"
      align="start"
      :ui="{
        viewport: '-m-1 p-1',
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
