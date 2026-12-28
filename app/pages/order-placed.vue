<script setup lang="ts">
// After "Plaseaza comanda" (redesign section 7): the order's number, what
// happens next and the phone number. The checkout opens it with the order's
// number, payment and delivery in the query.
import { COURIER_DELIVERY_DAYS, PICKUP_READY_DAYS } from '~~/shared/constants/order'

definePageMeta({
  middleware: ['authenticated']
})

const route = useRoute()
const orderNumber = typeof route.query.order === 'string' ? route.query.order : ''
const pickup = route.query.shipping === 'pickup'
const cash = route.query.payment === 'cash'

if (!orderNumber) {
  await navigateTo({ name: 'index' }, { replace: true })
}

// Today's texts (the delivery-time rule is the owner's open question).
const COURIER_NOTE = `Livrarea se face in ${COURIER_DELIVERY_DAYS} zile lucratoare de la primirea facturii proforme pe mail, dupa ce comanda a fost confirmata.`
const PICKUP_NOTE = `Comanda va fi pregatita in maximum ${PICKUP_READY_DAYS} zile lucratoare de la confirmare. Te vom anunta cand aceasta este gata de ridicare.`
// Cash on delivery is turned off, but an order placed with it still lands here.
const payment = cash
  ? pickup
    ? 'Platesti in numerar la ridicarea comenzii.'
    : 'Platesti in numerar la primirea coletului.'
  : 'Platesti prin transfer bancar suma din factura proforma.'
</script>

<template>
  <UContainer class="max-w-7xl py-10 sm:py-14">
    <div class="mx-auto max-w-xl">
      <h1 class="text-4xl font-bold text-highlighted">Comanda #{{ orderNumber }} a fost plasata</h1>
      <p class="mt-2 text-default">
        Iti multumim! Am trimis pe email confirmarea comenzii si factura proforma.
      </p>
      <div class="mt-6 rounded-sm border border-default bg-white p-5 text-sm">
        <h2 class="font-semibold text-highlighted">Urmatorul pas</h2>
        <p class="mt-1 text-pretty text-default">
          {{ payment }}
          {{ pickup ? PICKUP_NOTE : COURIER_NOTE }}
        </p>
      </div>
      <div class="mt-6 flex flex-col gap-2 sm:flex-row">
        <UButton :to="{ name: 'user-orders' }" size="lg" class="h-11 justify-center"
          >Vezi comanda</UButton
        >
        <UButton
          :to="{ name: 'index' }"
          size="lg"
          color="neutral"
          variant="outline"
          class="h-11 justify-center"
          >Inapoi la magazin</UButton
        >
      </div>
      <p class="mt-6 text-sm text-default">
        Intrebari despre comanda? Suna la
        <a
          href="tel:+40751022882"
          class="font-semibold whitespace-nowrap text-highlighted underline"
          >0751 022 882</a
        >.
      </p>
    </div>
  </UContainer>
</template>
