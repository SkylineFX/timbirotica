<script setup lang="ts">
// Redesign mockup: home page, section 8, mockup D (owner's pick, 2026-12-14):
// mockup C's hero, A's welcome section open on the page, B's Producatori.
// Real products and brands; sample slide and about texts.
</script>

<template>
  <UContainer class="my-6 flex flex-col gap-10 lg:my-8 lg:gap-12">
    <MockupsHomeHero />
    <MockupsHomeWelcome />
    <MockupsHomeProducts
      title="Produse recomandate"
      :query="{ recommended: 'true' }"
      to="/produse-recomandate"
    />
    <MockupsHomeProducts
      title="Hartie copiator alba"
      :query="{ category: 'hartie-copiator-alba' }"
      to="/c/hartie-copiator-alba"
    />
    <MockupsHomeProducts title="Produse noi" :query="{}" to="/c" />
    <MockupsHomeProducts title="Pixuri" :query="{ category: 'pixuri' }" to="/c/pixuri" />
    <MockupsHomeBrands />
    <MockupsHomeAbout />
  </UContainer>
</template>
