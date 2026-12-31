<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'

const route = useRoute()

const searchQuery = computed(() => (route.query.q as string) || '')
const apiQuery = computed(() => ({ q: searchQuery.value }))
const breadcrumbs: BreadcrumbItem[] = [
  { label: 'Acasa', to: { name: 'index' } },
  { label: 'Cautare' }
]
</script>

<template>
  <ProductList
    :title="`Rezultate pentru &quot;${searchQuery}&quot;`"
    :api-query="apiQuery"
    :breadcrumbs="breadcrumbs"
    :empty-message="`Nu au fost gasite produse pentru cautarea: &quot;${searchQuery}&quot;.`"
  />
</template>
