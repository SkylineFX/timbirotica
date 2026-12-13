<script setup lang="ts">
// One numbered part of the checkout (Livrare, Adresa de livrare, Factura,
// Plata): a thin line above, the number in a black circle.
defineProps<{ title: string; step: number }>()
</script>

<template>
  <section class="border-t border-default pt-5">
    <h2 class="mb-3 flex items-baseline gap-2 text-lg font-semibold text-highlighted">
      <span
        class="flex size-6 shrink-0 items-center justify-center self-center rounded-full bg-inverted text-xs text-inverted tabular-nums"
        aria-hidden="true"
        >{{ step }}</span
      >
      {{ title }}
    </h2>
    <slot />
  </section>
</template>
