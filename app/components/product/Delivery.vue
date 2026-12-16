<script setup lang="ts">
import {
  COURIER_DELIVERY_DAYS,
  COURIER_SHIPPING_COST,
  FREE_SHIPPING_THRESHOLD,
  RETURN_WINDOW_DAYS
} from '~~/shared/constants/order'

// The product page's "Livrare si retur": the two ways to get the product, with
// what each costs for this product alone, the shop's promises and the phone.
// An unavailable product has no delivery time: the box keeps the costs, drops
// the days and says what to do instead.
const props = defineProps<{ price: number; available: boolean }>()

const freeCourier = computed(() => props.price >= FREE_SHIPPING_THRESHOLD)
const ways = computed(() => [
  {
    icon: 'i-lucide-truck',
    title: 'Livrare prin curier',
    timing: props.available ? `${COURIER_DELIVERY_DAYS} zile lucratoare` : '',
    cost: freeCourier.value
      ? 'Gratuit'
      : `${COURIER_SHIPPING_COST}\u00a0lei · gratuit de la ${FREE_SHIPPING_THRESHOLD}\u00a0lei`
  },
  {
    icon: 'i-lucide-store',
    title: 'Ridicare personala',
    timing: props.available ? 'Gata in cel mult 2 zile lucratoare' : '',
    cost: 'Gratuit'
  }
])
const promises = [
  'Factura proforma pe email',
  // Cash on delivery is switched off at checkout (cashPaymentEnabled in
  // pages/checkout.vue): add "sau ramburs" back when it is switched on.
  'Plata prin transfer bancar',
  `Retur in ${RETURN_WINDOW_DAYS} zile`
]
</script>

<template>
  <section aria-labelledby="livrare-retur">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4">
      <h2 id="livrare-retur" class="text-base font-semibold text-highlighted">Livrare si retur</h2>
      <ULink
        :to="{ name: 'terms-and-conditions', hash: '#livrare' }"
        class="text-sm text-primary underline underline-offset-2 hover:decoration-2"
        >Vezi toate conditiile</ULink
      >
    </div>
    <p v-if="!available" class="mt-2 text-sm text-default">
      Produsul nu este in stoc acum. Pentru o alternativa, suna-ne sau vezi produsele similare de
      mai jos.
    </p>
    <ul class="mt-2 divide-y divide-default rounded-sm border border-default bg-white">
      <li v-for="way in ways" :key="way.title" class="flex gap-3 px-4 py-3">
        <UIcon
          :name="way.icon"
          class="mt-0.5 size-5 shrink-0 text-highlighted"
          aria-hidden="true"
        />
        <div class="min-w-0 flex-1 space-y-0.5 text-sm">
          <p class="font-semibold text-highlighted">{{ way.title }}</p>
          <p v-if="way.timing" class="text-default">{{ way.timing }}</p>
          <p class="font-medium text-muted tabular-nums">{{ way.cost }}</p>
        </div>
      </li>
    </ul>
    <ul class="mt-4 space-y-1.5 text-sm text-default">
      <li v-for="promise in promises" :key="promise" class="flex items-center gap-2">
        <UIcon name="i-lucide-check" class="size-4 shrink-0 text-highlighted" aria-hidden="true" />
        {{ promise }}
      </li>
    </ul>
    <div class="mt-4 flex gap-3 border-t border-default pt-4 text-sm">
      <UIcon
        name="i-lucide-phone"
        class="mt-0.5 size-5 shrink-0 text-highlighted"
        aria-hidden="true"
      />
      <p>
        <span class="block text-default">Ai o intrebare sau doresti o oferta?</span>
        <a
          href="tel:+40751022882"
          class="font-semibold text-highlighted underline-offset-2 hover:underline"
          >0751 022 882</a
        >
        <span class="text-muted"> · Luni - Vineri, 9-18</span>
      </p>
    </div>
  </section>
</template>
