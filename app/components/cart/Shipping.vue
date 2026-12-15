<script setup lang="ts">
// The cart panel's free-shipping line: what the cart still lacks for free
// courier delivery, with a thin bar, or one line once delivery is free.
// Pickup is always free, so the line speaks of the courier only.
import { amountToFreeShipping, FREE_SHIPPING_THRESHOLD } from '~~/shared/constants/order'
import { formatAmount } from '~~/shared/utils/format'

const { subtotal } = defineProps<{ subtotal: number }>()

const missing = computed(() => amountToFreeShipping(subtotal))
const progress = computed(() =>
  Math.round(Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100))
)
</script>

<template>
  <div>
    <p v-if="missing === 0" class="flex items-center gap-1.5 text-sm text-default">
      <UIcon name="i-lucide-check" class="size-4 shrink-0 text-success" aria-hidden="true" />
      Livrare gratuita prin curier
    </p>
    <template v-else>
      <p class="text-sm text-default">
        Adauga produse de
        <strong class="font-semibold text-highlighted tabular-nums"
          >{{ formatAmount(missing) }}&nbsp;lei</strong
        >
        pentru livrare gratuita.
      </p>
      <div
        class="mt-2 h-1 overflow-hidden rounded-full bg-elevated"
        role="progressbar"
        aria-label="Pana la livrarea gratuita"
        :aria-valuenow="progress"
        :aria-valuetext="`Adauga produse de ${formatAmount(missing)} lei pentru livrare gratuita`"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="h-full rounded-full bg-inverted" :style="{ width: `${progress}%` }" />
      </div>
    </template>
  </div>
</template>
