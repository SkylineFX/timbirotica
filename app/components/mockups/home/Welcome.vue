<script setup lang="ts">
// The welcome section (section 8 mockup D), open on the page: the page's h1, a
// line about the shop and the promises with the phone on the left, the quick
// links on the right.
import { findCategory } from '~~/shared/utils/categoryTree'
import { PROMISES, QUICK_SLUGS } from '~/utils/mockupHome'

const { data: tree } = await useCategoryTree()
const quick = QUICK_SLUGS.flatMap(
  (slug) => findCategory(tree.value ?? [], (node) => node.to === `/c/${slug}`) ?? []
)
const chip =
  'flex min-h-11 items-center rounded-full border border-accented bg-default px-4 text-sm text-default hover:border-inverted'
</script>

<template>
  <section class="grid gap-8 lg:grid-cols-2">
    <div class="flex flex-col gap-3">
      <h1 class="text-3xl font-bold text-balance text-highlighted lg:text-4xl">
        Birotica si papetarie pentru birou, scoala si acasa
      </h1>
      <p class="text-muted">Peste 10.000 de produse, preturi bune si un om real la telefon.</p>
      <ul class="mt-2 grid gap-2">
        <li v-for="item in PROMISES" :key="item.text" class="flex items-center gap-3">
          <UIcon :name="item.icon" class="size-5 shrink-0 text-muted" />
          {{ item.text }}
        </li>
      </ul>
    </div>
    <div class="flex flex-col gap-3">
      <h2 class="text-lg font-semibold text-highlighted">Cautate des</h2>
      <ul class="flex flex-wrap gap-2">
        <li v-for="node in quick" :key="node.id">
          <NuxtLink :to="node.to" :class="chip">{{ node.label }}</NuxtLink>
        </li>
      </ul>
      <UButton
        to="/c"
        variant="link"
        trailing-icon="i-lucide-arrow-right"
        class="mt-auto self-start px-0"
      >
        Toate cele 17 categorii
      </UButton>
    </div>
  </section>
</template>
