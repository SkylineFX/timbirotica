<script setup lang="ts">
import type { InternalApi } from 'nitropack/types'

// "Vazute recent" on the product page: the products this browser opened
// before, newest first, without the one on the page, which is then added to
// the list. The list lives in localStorage (useRecentlyViewed), so the row
// appears after the page loads, below the fold, and only when there is
// something to show.
type ListedProduct = InternalApi['/api/products']['get']['products'][number]

const props = defineProps<{ productId: number }>()

const { readRecentlyViewed, recordRecentlyViewed, clearRecentlyViewed } = useRecentlyViewed()
const products = ref<ListedProduct[]>([])

onMounted(async () => {
  const ids = readRecentlyViewed().filter((id) => id !== props.productId)
  recordRecentlyViewed(props.productId)
  if (!ids.length) return
  try {
    const answer = await $fetch('/api/products', {
      query: { ids: ids.join(','), limit: ids.length, facets: '0' }
    })
    // Back in the order they were viewed; a product removed since is left out.
    const byId = new Map(answer.products.map((product) => [product.id, product]))
    products.value = ids.flatMap((id) => byId.get(id) ?? [])
  } catch {
    // The row is a convenience: if the lookup fails, it stays hidden.
  }
})

function clear() {
  clearRecentlyViewed()
  products.value = []
}
</script>

<template>
  <ProductRow v-if="products.length" title="Vazute recent" :products="products">
    <template #action>
      <UButton
        color="neutral"
        variant="link"
        class="px-0 py-0 text-xs text-muted underline underline-offset-2 hover:text-highlighted max-sm:-my-2 max-sm:min-h-11 sm:ml-3"
        @click="clear"
        >Sterge istoricul</UButton
      >
    </template>
  </ProductRow>
</template>
