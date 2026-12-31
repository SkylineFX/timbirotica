<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { CartProduct } from '~/composables/useCart'
import { formatAmount } from '~~/shared/utils/format'

const props = defineProps<{
  // Listings also send the brand; the cart's products don't carry it.
  product: CartProduct & { brand?: { name: string } | null }
  to: RouteLocationRaw
}>()

const { addToCart } = useCart()

// This card's own loading state: a click before its add resolves is ignored,
// and an add takes at least ADD_MIN_BUSY_MS (useCart), so a double click adds
// once, signed in or not. useCart's isLoading is shared by the whole page, so
// it would spin every card. Adds from different cards are sent one at a time
// by useCart.
const adding = ref(false)
// After an add that worked, the button shows a tick for a moment. The toast
// announces the add to screen readers.
const added = ref(false)
let addedTimer: ReturnType<typeof setTimeout> | undefined
const ADDED_TICK_MS = 1500
const add = async () => {
  if (adding.value) return
  adding.value = true
  try {
    if (await addToCart(props.product)) {
      added.value = true
      clearTimeout(addedTimer)
      addedTimer = setTimeout(() => (added.value = false), ADDED_TICK_MS)
    }
  } finally {
    adding.value = false
  }
}
onBeforeUnmount(() => clearTimeout(addedTimer))

const { favorites, addToFavorites, removeFromFavorites } = useFavorites()

const isFavorite = computed(() => favorites.value.some((f) => f.productId === props.product.id))
const available = computed(() => props.product.stock > 0)
const price = computed(() => `${formatAmount(props.product.price)}\u00a0lei`)

// No photo: the placeholder shows at once, without the skeleton.
const imageLoaded = ref(!props.product.images?.[0])

const toggleFavorite = async () => {
  if (isFavorite.value) {
    const fav = favorites.value.find((f) => f.productId === props.product.id)
    if (fav) await removeFromFavorites(fav.id)
  } else {
    await addToFavorites(props.product)
  }
}
</script>

<template>
  <!-- The name's link covers the whole card (its ::after), so a click anywhere
       opens the product; the heart and the cart button sit above it. -->
  <article
    class="group relative flex h-full flex-col rounded-sm border border-default bg-white transition-colors hover:border-accented"
  >
    <div class="relative aspect-square overflow-hidden rounded-t-sm bg-white">
      <USkeleton v-if="!imageLoaded" class="absolute inset-0 h-full w-full" />
      <ProductImage
        :src="product.images?.[0]"
        alt=""
        loading="lazy"
        icon-class="h-10 w-10 text-dimmed"
        class="absolute inset-0 h-full w-full object-contain p-4 transition-opacity duration-200"
        :class="imageLoaded ? 'opacity-100' : 'opacity-0'"
        @load="imageLoaded = true"
        @error="imageLoaded = true"
      />
      <UButton
        icon="i-lucide-heart"
        :color="isFavorite ? 'primary' : 'neutral'"
        variant="ghost"
        :aria-label="isFavorite ? 'Sterge de la favorite' : 'Adauga la favorite'"
        class="absolute top-1 right-1 z-10 size-11 justify-center rounded-full"
        :class="isFavorite ? 'bg-primary-50 text-primary' : 'bg-white/90 text-highlighted'"
        @click="toggleFavorite"
      />
    </div>

    <div class="flex flex-1 flex-col gap-1.5 p-3">
      <p
        class="min-h-[1.35em] truncate text-xs text-muted"
        :aria-hidden="!product.brand || undefined"
        translate="no"
      >
        {{ product.brand?.name }}
      </p>
      <NuxtLink
        :to="to"
        class="line-clamp-3 min-h-[4.125em] text-sm leading-snug text-highlighted group-hover:underline after:absolute after:inset-0"
      >
        {{ product.name }}
      </NuxtLink>
      <p class="text-xs text-muted">
        Cod: <span class="font-mono text-default" translate="no">{{ product.sku || '-' }}</span>
      </p>
      <p class="flex items-center gap-1.5 text-xs text-default">
        <span
          class="size-2 shrink-0 rounded-full"
          :class="available ? 'bg-green-600' : 'bg-red-600'"
          aria-hidden="true"
        />
        {{ available ? 'Disponibil' : 'Indisponibil' }}
      </p>

      <div class="mt-auto flex items-end justify-between gap-2 pt-1">
        <p class="text-lg font-bold text-highlighted tabular-nums">{{ price }}</p>
        <UButton
          :icon="added ? 'i-lucide-check' : 'i-lucide-shopping-cart'"
          :aria-label="added ? 'Adaugat in cos' : 'Adauga in cos'"
          :loading="adding"
          :disabled="!available"
          class="relative z-10 size-11 shrink-0 justify-center"
          @click="add"
        />
      </div>
    </div>
  </article>
</template>
