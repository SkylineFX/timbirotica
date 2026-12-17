<script setup lang="ts">
useSeoMeta({
  title: 'Articole de birotica si papetarie',
  ogTitle: 'Timbirotica · Articole de birotica si papetarie'
})

useHead({
  link: [{ rel: 'preconnect', href: 'https://cdn.timbirotica.ro' }]
})
</script>

<template>
  <div>
    <!-- The page's main title for screen readers and search engines. -->
    <h1 class="sr-only">Timbirotica · Articole de birotica si papetarie</h1>
    <HomeCatalogHero />
    <UContainer class="my-6 flex flex-col gap-10 lg:my-10 lg:gap-12">
      <CategoryCarousel title="Produse recomandate" recommended layout="grid" />
    </UContainer>
    <HomeWelcome />
    <UContainer class="my-6 flex flex-col gap-10 lg:my-10 lg:gap-12">
      <CategoryCarousel :category-id="162" />
      <CategoryCarousel :category-id="73" />
    </UContainer>
    <HomePromoSlideshow />
    <UContainer class="my-6 flex flex-col gap-10 lg:my-10 lg:gap-12">
      <HomeBrands />
      <HomeAbout />
    </UContainer>
  </div>
</template>
