<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'
import { formatCount } from '~~/shared/utils/format'

useSeoMeta({
  title: 'Producatori',
  description:
    'Lista completa a producatorilor de birotica si papetarie disponibili in magazinul Timbirotica.',
  ogTitle: 'Producatori · Timbirotica',
  ogDescription:
    'Lista completa a producatorilor de birotica si papetarie disponibili in magazinul Timbirotica.'
})

const { data: brands } = await useBrandList()

const query = ref('')
const filteredBrands = computed(() => {
  const list = brands.value ?? []
  const q = query.value.trim().toLowerCase()
  if (!q) return list
  return list.filter((b) => b.label.toLowerCase().includes(q))
})

const breadcrumbs: BreadcrumbItem[] = [
  { label: 'Acasa', to: { name: 'index' } },
  { label: 'Producatori' }
]
</script>

<template>
  <UContainer class="max-w-7xl pt-4 pb-8 lg:pt-6 lg:pb-12">
    <UBreadcrumb :items="breadcrumbs" class="mb-3" />

    <header
      class="mb-6 flex flex-col gap-4 border-b border-default pb-6 sm:flex-row sm:items-end sm:justify-between"
    >
      <div>
        <h1 class="text-3xl font-bold text-highlighted lg:text-4xl">Producatori</h1>
        <p class="mt-1 text-sm text-muted">
          {{ formatCount(filteredBrands.length, 'marca disponibila', 'marci disponibile') }}
        </p>
      </div>
      <UInput
        v-model="query"
        type="search"
        icon="i-lucide-search"
        placeholder="Cauta producator..."
        aria-label="Cauta producator"
        class="w-full sm:w-64"
      />
    </header>

    <div
      v-if="filteredBrands.length === 0"
      class="rounded-sm border border-default bg-white px-6 py-12 text-center"
    >
      <p class="text-base font-medium text-highlighted">Nu am gasit niciun producator</p>
      <p class="mt-1 text-sm text-muted">Incearca un alt nume sau sterge cautarea.</p>
      <UButton color="neutral" variant="outline" class="mt-4 min-h-11 bg-white" @click="query = ''">
        Arata toti producatorii
      </UButton>
    </div>

    <div v-else class="overflow-hidden rounded-sm border border-default bg-white">
      <ul class="-mr-px -mb-px grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        <li
          v-for="brand in filteredBrands"
          :key="brand.to"
          class="border-r border-b border-default bg-white"
        >
          <NuxtLink
            :to="brand.to"
            class="group flex h-full flex-col items-center justify-between gap-3 p-4 transition-colors hover:bg-elevated"
          >
            <div class="flex h-12 w-full items-center justify-center">
              <NuxtImg
                v-if="brand.image"
                :src="brand.image"
                :alt="brand.label"
                loading="lazy"
                class="max-h-11 max-w-[min(100%,110px)] object-contain"
              />
            </div>
            <span
              translate="no"
              class="max-w-full truncate text-xs font-medium text-default group-hover:text-highlighted group-hover:underline"
            >
              {{ brand.label }}
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </UContainer>
</template>
