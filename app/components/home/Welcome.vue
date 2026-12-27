<script setup lang="ts">
// Full-width white welcome band on the home page: heading, shop promises with
// phone, and "Cautate des" quick links to popular subcategories.
import { findCategory } from '~~/shared/utils/categoryTree'
import { HOME_PROMISES, HOME_QUICK_SLUGS } from '~/utils/homeContent'

const { data: tree } = await useCategoryTree()
const totalCategories = computed(() => tree.value?.length || 17)
const quick = computed(() =>
  HOME_QUICK_SLUGS.flatMap(
    (slug) => findCategory(tree.value ?? [], (node) => node.to === `/c/${slug}`) ?? []
  )
)
const chip =
  'flex min-h-11 items-center rounded-full border border-default bg-page px-4 text-sm text-default transition-colors hover:border-inverted hover:bg-elevated'
</script>

<template>
  <section
    class="border-y border-default bg-white py-8 lg:py-12"
    aria-labelledby="home-welcome-title"
  >
    <UContainer class="grid gap-8 lg:grid-cols-2">
      <div class="flex flex-col gap-3">
        <h2
          id="home-welcome-title"
          class="text-3xl font-bold text-balance text-highlighted lg:text-4xl"
        >
          Birotica si papetarie pentru birou, scoala si acasa
        </h2>
        <p class="text-muted">Peste 10.000 de produse la preturi avantajoase.</p>
        <ul class="mt-2 grid gap-2">
          <li v-for="item in HOME_PROMISES" :key="item.text" class="flex items-center gap-3">
            <UIcon :name="item.icon" class="size-5 shrink-0 text-muted" aria-hidden="true" />
            {{ item.text }}
          </li>
          <li class="flex items-center gap-3">
            <UIcon name="i-lucide-phone" class="size-5 shrink-0 text-muted" aria-hidden="true" />
            <span>
              <span>Comenzi la telefon: </span>
              <a
                href="tel:+40751022882"
                class="font-semibold whitespace-nowrap text-highlighted hover:underline"
                >0751 022 882</a
              >
              <span> (L-V, 9-18)</span>
            </span>
          </li>
        </ul>
      </div>
      <div class="flex flex-col gap-3">
        <h3 class="text-lg font-semibold text-highlighted">Cautate des</h3>
        <ul class="flex flex-wrap gap-2">
          <li v-for="node in quick" :key="node.id">
            <NuxtLink :to="node.to" :class="chip">{{ node.label }}</NuxtLink>
          </li>
        </ul>
        <UButton
          :to="{ name: 'c' }"
          variant="link"
          trailing-icon="i-lucide-arrow-right"
          class="mt-auto min-h-11 self-start px-0"
        >
          Toate cele {{ totalCategories }} categorii
        </UButton>
      </div>
    </UContainer>
  </section>
</template>
