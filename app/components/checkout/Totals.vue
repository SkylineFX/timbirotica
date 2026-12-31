<script setup lang="ts">
// The order's subtotal, delivery and total, with the VAT the total includes.
defineProps<{
  subtotal: string
  shippingLabel: string
  shipping: string
  total: string
  vat: string
  // what is left until courier delivery is free
  missing?: string
}>()
</script>

<template>
  <div class="space-y-2 text-sm">
    <dl class="space-y-2">
      <div class="flex justify-between gap-4">
        <dt class="text-default">Subtotal produse</dt>
        <dd class="text-highlighted tabular-nums">{{ subtotal }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-default">{{ shippingLabel }}</dt>
        <dd class="text-highlighted tabular-nums">{{ shipping }}</dd>
      </div>
    </dl>
    <p v-if="missing" class="text-muted">
      Adauga produse de
      <strong class="font-semibold text-highlighted tabular-nums">{{ missing }}</strong>
      pentru livrare gratuita.
    </p>
    <dl class="flex items-baseline justify-between gap-4 border-t border-default pt-3">
      <dt class="text-base font-semibold text-highlighted">Total</dt>
      <dd class="text-2xl font-bold text-highlighted tabular-nums">{{ total }}</dd>
    </dl>
    <p class="text-right text-muted">Include TVA {{ vat }}</p>
  </div>
</template>
