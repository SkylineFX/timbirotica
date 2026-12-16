<script setup lang="ts">
import {
  COURIER_DELIVERY_DAYS,
  COURIER_SHIPPING_COST,
  FREE_SHIPPING_THRESHOLD,
  RETURN_WINDOW_DAYS
} from '~~/shared/constants/order'
import { formatPickupReadyDate } from '~~/shared/utils/format'

// The product page's "Livrare si retur": the two ways to get the product, with
// what each costs for this product alone, the shop's promises and the phone.
// An unavailable product keeps the costs and drops the delivery times.
const props = defineProps<{ price: number; available: boolean }>()

// Keep SSR and initial hydration in sync across the 14:00 / midnight boundary,
// then refresh on mount so long-lived tabs stay current.
const pickupReadyNote = useState('pickup-ready-note', () => formatPickupReadyDate())
onMounted(() => {
  pickupReadyNote.value = formatPickupReadyDate()
})

const freeCourier = computed(() => props.price >= FREE_SHIPPING_THRESHOLD)
const ways = computed(() => [
  {
    icon: 'i-lucide-truck',
    title: 'Livrare prin curier',
    cost: freeCourier.value ? 'Gratuit' : `${COURIER_SHIPPING_COST}\u00a0lei`,
    note: [
      props.available && `${COURIER_DELIVERY_DAYS} zile lucratoare`,
      !freeCourier.value && `gratuit de la ${FREE_SHIPPING_THRESHOLD}\u00a0lei`
    ]
      .filter(Boolean)
      .join(' · ')
  },
  {
    icon: 'i-lucide-store',
    title: 'Ridicare personala',
    cost: 'Gratuit',
    note: props.available ? pickupReadyNote.value : ''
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
    <ul class="mt-2 divide-y divide-default rounded-sm border border-default bg-white">
      <li v-for="way in ways" :key="way.title" class="flex gap-3 px-4 py-3">
        <UIcon
          :name="way.icon"
          class="mt-0.5 size-5 shrink-0 text-highlighted"
          aria-hidden="true"
        />
        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap justify-between gap-x-3 text-sm">
            <span class="font-semibold text-highlighted">{{ way.title }}</span>
            <span class="font-semibold text-highlighted tabular-nums">{{ way.cost }}</span>
          </p>
          <p v-if="way.note" class="text-sm text-muted">{{ way.note }}</p>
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
