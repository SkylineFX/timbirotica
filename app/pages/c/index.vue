<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'

useSeoMeta({
  title: 'Toate categoriile',
  description: 'Descopera toate categoriile de birotica si papetarie disponibile pe Timbirotica.',
  ogTitle: 'Toate categoriile · Timbirotica',
  ogDescription: 'Descopera toate categoriile de birotica si papetarie disponibile pe Timbirotica.'
})

const { data: categories } = await useCategoryTree()

const breadcrumbs: BreadcrumbItem[] = [
  { label: 'Acasa', to: { name: 'index' } },
  { label: 'Toate categoriile' }
]

const moreSubcategories = (n: number) =>
  n === 1
    ? '+ inca o subcategorie'
    : n >= 20
      ? `+ inca ${n} de subcategorii`
      : `+ inca ${n} subcategorii`
</script>

<template>
  <UContainer class="max-w-7xl pt-4 pb-8 lg:pt-6 lg:pb-12">
    <UBreadcrumb :items="breadcrumbs" class="mb-3" />

    <header class="mb-8 border-b border-default pb-6">
      <h1 class="text-3xl font-bold text-highlighted lg:text-4xl">Toate categoriile</h1>
      <p class="mt-1 text-sm text-muted">{{ categories?.length ?? 0 }} categorii principale</p>
    </header>

    <ul class="grid auto-rows-fr grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      <li
        v-for="category in categories"
        :key="category.id"
        class="flex min-h-40 overflow-hidden rounded-sm border border-default bg-white transition-colors hover:border-accented"
      >
        <NuxtLink
          :to="category.to"
          tabindex="-1"
          aria-hidden="true"
          class="flex w-2/5 shrink-0 items-center justify-center border-r border-default bg-white p-4"
        >
          <NuxtImg
            v-if="category.image"
            :src="category.image"
            alt=""
            loading="lazy"
            class="max-h-32 max-w-full object-contain"
          />
          <UIcon v-else name="i-lucide-image" class="size-8 text-muted" aria-hidden="true" />
        </NuxtLink>

        <div class="flex min-w-0 flex-1 flex-col p-4">
          <h2 class="text-base leading-snug font-semibold text-balance text-highlighted">
            <NuxtLink
              :to="category.to"
              class="transition-colors hover:text-primary hover:underline"
            >
              {{ category.label }}
            </NuxtLink>
          </h2>

          <ul
            v-if="category.children && category.children.length > 0"
            class="mt-2.5 flex flex-1 flex-col gap-1"
          >
            <li v-for="sub in category.children.slice(0, 3)" :key="sub.id">
              <NuxtLink
                :to="sub.to"
                class="block truncate text-sm text-default transition-colors hover:text-primary hover:underline"
              >
                {{ sub.label }}
              </NuxtLink>
            </li>
            <li v-if="category.children.length > 3" class="mt-auto pt-2">
              <NuxtLink
                :to="category.to"
                class="inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:underline sm:min-h-0"
              >
                {{ moreSubcategories(category.children.length - 3) }}
              </NuxtLink>
            </li>
          </ul>

          <div v-else class="mt-auto pt-3">
            <NuxtLink
              :to="category.to"
              class="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline sm:min-h-0"
            >
              Vezi produse &rarr;
            </NuxtLink>
          </div>
        </div>
      </li>
    </ul>
  </UContainer>
</template>
