<script setup lang="ts">
// A product row from the listing API, shown with the shop's ProductRow and
// today's "Vezi tot" link.
const { title, query, to } = defineProps<{
  title: string
  query: Record<string, string>
  to: string
}>()

const { data } = await useFetch('/api/products', {
  key: `mock-home-${title}`,
  query: { limit: 10, facets: '0', ...query }
})
const products = computed(() => data.value?.products ?? [])
</script>

<template>
  <ProductRow :title="title" :products="products">
    <template #action>
      <UButton
        class="self-center py-0 text-xs max-sm:min-h-11"
        :to="to"
        :aria-label="`Vezi tot: ${title}`"
        color="primary"
        variant="link"
      >
        <span class="block sm:hidden">Vezi tot</span>
        <template #trailing>
          <UIcon name="i-lucide-arrow-right" class="h-4 w-4 sm:h-5 sm:w-5" />
        </template>
      </UButton>
    </template>
  </ProductRow>
</template>
