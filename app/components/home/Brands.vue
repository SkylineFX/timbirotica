<script setup lang="ts">
// A static grid of 18 brand logos in one bordered white panel, replacing the
// endless marquee.
const { data: brands } = useBrandList()
const shown = computed(() => (brands.value ?? []).filter((b) => b.image).slice(0, 18))
</script>

<template>
  <section class="flex flex-col gap-4" aria-labelledby="home-brands-title">
    <div
      class="flex items-center justify-between gap-3 border-b border-default pb-1 sm:justify-start sm:gap-1"
    >
      <h2 id="home-brands-title" class="text-xl font-bold text-highlighted lg:text-2xl">
        Producatori
      </h2>
      <UButton
        class="self-center py-0 text-xs max-sm:-my-2 max-sm:min-h-11 max-sm:px-0 sm:px-1"
        :to="{ name: 'brands' }"
        :aria-label="`Toti cei ${brands?.length ?? 0} producatori`"
        variant="link"
      >
        <span class="block sm:hidden">Vezi tot</span>
        <template #trailing>
          <UIcon name="i-lucide-arrow-right" class="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
        </template>
      </UButton>
    </div>
    <ul
      class="grid grid-cols-3 overflow-hidden rounded-sm border border-default bg-default sm:grid-cols-4 lg:grid-cols-6 [&>li]:-me-px [&>li]:-mb-px [&>li]:border-e [&>li]:border-b [&>li]:border-default"
    >
      <li v-for="brand in shown" :key="brand.to">
        <NuxtLink
          :to="brand.to"
          class="flex h-20 items-center justify-center p-4 transition-colors hover:bg-elevated"
        >
          <img
            :src="brand.image!"
            :alt="brand.label"
            loading="lazy"
            translate="no"
            class="max-h-11 max-w-[min(100%,110px)] object-contain"
          />
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
