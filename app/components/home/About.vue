<template>
  <section class="max-w-[65ch] text-sm text-muted" aria-labelledby="home-about-title">
    <h2 id="home-about-title" class="mb-1 text-base font-semibold text-highlighted">
      Despre Timbirotica
    </h2>
    <p class="text-pretty">
      <span
        >Timbirotica este magazinul online al Eurotimalex SRL din Sector 6, Bucuresti, unde gasesti
        peste 10.000 de articole de birotica si papetarie: hartie, instrumente de scris, dosare si
        bibliorafturi, consumabile, rechizite. Livram prin curier in toata tara sau poti ridica
        comanda de la </span
      ><NuxtLink
        :to="{ name: 'about', hash: '#locatie' }"
        class="font-medium text-primary hover:underline"
        >sediul nostru</NuxtLink
      >.
    </p>
  </section>
</template>
