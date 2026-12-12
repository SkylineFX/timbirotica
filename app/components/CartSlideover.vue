<script setup lang="ts">
// The cart panel, opened from the header's "Cos" button and from the
// "Vezi cosul" button of the toast after an add.
import { formatAmount, formatProductCount } from '~~/shared/utils/format'

const { cartItems, total, isCartOpen } = useCart()
const { loggedIn } = useUserSession()

function close() {
  isCartOpen.value = false
}
</script>

<template>
  <USlideover
    v-model:open="isCartOpen"
    side="right"
    :ui="{ body: 'overscroll-contain py-0 sm:py-0' }"
  >
    <template #title>
      Cosul tau
      <!-- Lines, like the header's count. -->
      <span v-if="cartItems.length" class="font-normal text-muted"
        >({{ formatProductCount(cartItems.length) }})</span
      >
    </template>

    <template #body>
      <div v-if="cartItems.length === 0" class="flex flex-col items-start gap-2 py-10">
        <h3 class="text-lg font-semibold text-highlighted">Cosul tau este gol</h3>
        <p class="max-w-[40ch] text-default">
          Cauta un produs dupa nume sau cod, ori alege o categorie din meniu.
        </p>
        <div class="mt-4 flex w-full flex-col gap-2">
          <UButton size="lg" block class="h-11 justify-center" @click="close"
            >Continua cumparaturile</UButton
          >
          <template v-if="!loggedIn">
            <UButton
              size="lg"
              color="neutral"
              variant="outline"
              block
              class="h-11 justify-center"
              :to="{ name: 'user-login' }"
              @click="close"
              >Autentifica-te</UButton
            >
            <p class="text-sm text-muted">
              Ai pus produse in cos din contul tau? Le vezi dupa ce te autentifici.
            </p>
          </template>
        </div>
      </div>
      <ul v-else>
        <CartPanelLine v-for="item in cartItems" :key="item.id || item.productId" :item="item" />
      </ul>
    </template>

    <template v-if="cartItems.length" #footer>
      <div class="flex w-full flex-col gap-3">
        <CartShipping :subtotal="total" />
        <div>
          <div class="flex items-baseline justify-between gap-6">
            <span class="font-semibold text-highlighted">Subtotal</span>
            <span class="text-xl font-bold text-highlighted tabular-nums"
              >{{ formatAmount(total) }}&nbsp;lei</span
            >
          </div>
          <p class="mt-1 text-sm text-muted">Preturile includ TVA.</p>
        </div>
        <UButton
          size="xl"
          block
          :to="{ name: 'checkout' }"
          trailing-icon="i-lucide-arrow-right"
          class="h-12 justify-center"
          @click="close"
          >Continua spre livrare</UButton
        >
      </div>
    </template>
  </USlideover>
</template>
