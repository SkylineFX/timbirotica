<script setup lang="ts">
// One product in the cart panel: photo, name and code, the delete button on
// its own at the top right (away from the minus), then the quantity and the
// line total, with the unit price under it when there is more than one.
// The name always takes two lines' room, so every line has the same height.
// The checkout page lists the cart with CartItem until section 7 of the
// redesign rebuilds it.
import { useCart, type CartLine } from '~/composables/useCart'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import { formatAmount } from '~~/shared/utils/format'
import { fromBani, toBani } from '~~/shared/utils/money'
import { productPage } from '~/utils/productPage'

const { item } = defineProps<{ item: CartLine }>()

// linesLocked: an order is being placed or the whole cart is changing, so the
// lines can't be edited.
const { removeFromCart, updateQuantity, linesLocked } = useCart()

// While the line is removed, its delete button spins and ignores clicks, at
// least REMOVE_MIN_BUSY_MS (useCart), so a double click removes one line. Its
// quantity can't change meanwhile.
const removing = ref(false)
const remove = async () => {
  if (removing.value) return
  removing.value = true
  try {
    await removeFromCart(item.id)
  } finally {
    removing.value = false
  }
}

const lei = (amount: number) => `${formatAmount(amount)}\u00a0lei`
const price = computed(() => item.product?.price ?? 0)
const lineTotal = computed(() => lei(fromBani(toBani(price.value) * item.quantity)))
// The order refuses a product that is out of stock, so the line says so.
const unavailable = computed(() => (item.product?.stock ?? 1) <= 0)
</script>

<template>
  <li class="flex gap-3 border-b border-default py-4">
    <!-- The name is the link for keyboards and screen readers; the photo is a
         second way in for the mouse. -->
    <NuxtLink
      v-if="item.product"
      :to="productPage(item.product)"
      tabindex="-1"
      aria-hidden="true"
      class="flex size-18 shrink-0 items-center justify-center rounded-sm border border-default bg-white p-1"
    >
      <ProductImage
        :src="item.product.images?.[0]"
        alt=""
        loading="lazy"
        class="size-full object-contain"
      />
    </NuxtLink>
    <div class="min-w-0 flex-1">
      <div class="flex gap-1">
        <div class="min-w-0 flex-1">
          <NuxtLink
            v-if="item.product"
            :to="productPage(item.product)"
            class="line-clamp-2 min-h-[2.75em] text-sm leading-snug text-highlighted hover:underline"
            >{{ item.product.name }}</NuxtLink
          >
          <p v-if="item.product?.sku" class="mt-1 text-xs text-muted">
            Cod: <span class="font-mono text-default" translate="no">{{ item.product.sku }}</span>
          </p>
          <p
            v-if="unavailable"
            class="mt-1 flex items-center gap-1.5 text-xs font-semibold text-error"
          >
            <span class="size-2 shrink-0 rounded-full bg-red-600" aria-hidden="true" />
            Indisponibil: sterge-l ca sa poti comanda
          </p>
        </div>
        <UButton
          icon="i-lucide-trash-2"
          color="neutral"
          variant="ghost"
          :aria-label="`Sterge din cos: ${item.product?.name ?? 'produsul'}`"
          :disabled="linesLocked"
          :loading="removing"
          class="-mt-2 -mr-2 size-11 shrink-0 justify-center text-muted hover:text-highlighted"
          @click="remove"
        />
      </div>
      <div class="mt-2 flex items-center justify-between gap-3">
        <!-- Stops at 1: holding the minus button, an arrow key or the wheel
             shouldn't delete a line. Removal is the delete button only. -->
        <UInputNumber
          :model-value="item.quantity"
          :min="1"
          :max="CART_MAX_QUANTITY"
          :step="1"
          size="sm"
          color="neutral"
          :increment="{ color: 'neutral' }"
          :decrement="{ color: 'neutral' }"
          disable-wheel-change
          :aria-label="`Cantitate: ${item.product?.name ?? 'produs'}`"
          :disabled="linesLocked || removing"
          class="w-28"
          :ui="{ base: 'h-9' }"
          @update:model-value="(value) => updateQuantity(item.id, Number(value))"
        />
        <div class="text-right">
          <p class="font-bold text-highlighted tabular-nums">{{ lineTotal }}</p>
          <p v-if="item.quantity > 1" class="text-xs text-muted tabular-nums">
            {{ lei(price) }} / buc.
          </p>
        </div>
      </div>
    </div>
  </li>
</template>
