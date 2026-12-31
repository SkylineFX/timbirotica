<script setup lang="ts">
import { ref, computed } from 'vue'
import type { InternalApi } from 'nitropack/types'
import type { RouteLocationRaw } from 'vue-router'
import { findCategory } from '~~/shared/utils/categoryTree'

// The listing endpoint's own response type: a hand-written copy here had
// drifted (an `image` field the API doesn't send, no `stock`).
type ApiResponse = InternalApi['/api/products']['get']

const props = defineProps<{
  categoryId?: number
  recommended?: boolean
  title?: string
  layout?: 'carousel' | 'grid'
}>()

const displayTitle = ref(props.title)
const displayLink = ref<RouteLocationRaw | undefined>(undefined)
const fetchUrl = ref<string | undefined>(undefined)

if (props.categoryId) {
  // The category's name and link come from the tree the header menu loads
  // (same request, useCatalogMenus.ts), not from a request of their own.
  const { data: categoryTree } = await useCategoryTree()
  const category = findCategory(categoryTree.value ?? [], (node) => node.id === props.categoryId)
  if (category) {
    if (!displayTitle.value) {
      displayTitle.value = category.label
    }
    displayLink.value = category.to
    // The product list filters by slug, the end of the category's /c/<slug> link.
    fetchUrl.value = `/api/products?category=${category.to.slice('/c/'.length)}&limit=10&facets=0`
  }
} else if (props.recommended) {
  if (!displayTitle.value) {
    displayTitle.value = 'Produse Recomandate'
  }
  displayLink.value = { name: 'featured-products' }
  fetchUrl.value = `/api/products?recommended=true&limit=10&facets=0`
}

const { data: response } = await useFetch<ApiResponse>(() => fetchUrl.value || '')

const items = computed(() => response.value?.products?.slice(0, 10) || [])
</script>

<template>
  <ProductRow :title="displayTitle ?? ''" :products="items" :layout="layout">
    <template #action>
      <UButton
        v-if="displayLink"
        class="self-center py-0 text-xs max-sm:-my-2 max-sm:min-h-11 max-sm:px-0 sm:px-1"
        :to="displayLink"
        :aria-label="`Vezi tot: ${displayTitle}`"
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
