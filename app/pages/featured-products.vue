<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'
const route = useRoute()
const title = 'Produse Recomandate'
const apiQuery = computed(() => ({ recommended: 'true' }))
const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: 'Acasa', to: { name: 'index' } },
  { label: title, to: route.path }
])

const description = 'Selectia noastra de produse recomandate la preturi avantajoase.'

useSeoMeta({
  title,
  description,
  ogTitle: `${title} · Timbirotica`,
  ogDescription: description
})
</script>

<template>
  <ProductList
    :title="title"
    :api-query="apiQuery"
    :breadcrumbs="breadcrumbs"
    empty-message="Nu am gasit produse recomandate in acest moment."
  />
</template>
