<script setup lang="ts">
// The favorites panel (signed in only), in the cart panel's line style, with
// each product's stock, so an unavailable product's cart button reads as such.
// The name always takes two lines' room, so every line has the same height.
import type { FavoriteProduct } from '~/composables/useFavorites'
import { formatAmount, formatProductCount } from '~~/shared/utils/format'
import { productPage } from '~/utils/productPage'

const { favorites, isFavoritesOpen, removeFromFavorites } = useFavorites()
const { addToCart, cartLocked } = useCart()

// The products being added: each one's button shows a spinner and ignores a
// second click until the add resolves, at least ADD_MIN_BUSY_MS (useCart), so
// a double click adds once. A different product's button still works; useCart
// sends the adds one at a time.
const addingProductIds = ref(new Set<number>())
const add = async (product: FavoriteProduct) => {
  if (!product || addingProductIds.value.has(product.id)) return
  addingProductIds.value.add(product.id)
  try {
    await addToCart(product)
  } finally {
    addingProductIds.value.delete(product.id)
  }
}

function close() {
  isFavoritesOpen.value = false
}
</script>

<template>
  <USlideover
    v-model:open="isFavoritesOpen"
    side="right"
    :ui="{ body: 'overscroll-contain py-0 sm:py-0' }"
  >
    <template #title>
      Favorite
      <span v-if="favorites.length" class="font-normal text-muted"
        >({{ formatProductCount(favorites.length) }})</span
      >
    </template>

    <template #body>
      <div v-if="favorites.length === 0" class="flex flex-col items-start gap-2 py-10">
        <h3 class="text-lg font-semibold text-highlighted">Nu ai produse favorite</h3>
        <p class="max-w-[40ch] text-default">
          Apasa inima de pe un produs ca sa il pastrezi aici si sa il gasesti usor data viitoare.
        </p>
        <UButton size="lg" block class="mt-4 h-11 justify-center" @click="close"
          >Continua cumparaturile</UButton
        >
      </div>
      <ul v-else>
        <li
          v-for="item in favorites"
          :key="item.id"
          class="flex gap-3 border-b border-default py-4"
        >
          <!-- The name is the link for keyboards and screen readers. -->
          <NuxtLink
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
                  :to="productPage(item.product)"
                  class="line-clamp-2 min-h-[2.75em] text-sm leading-snug text-highlighted hover:underline"
                  >{{ item.product.name }}</NuxtLink
                >
                <p v-if="item.product.sku" class="mt-1 text-xs text-muted">
                  Cod:
                  <span class="font-mono text-default" translate="no">{{ item.product.sku }}</span>
                </p>
              </div>
              <UButton
                icon="i-lucide-trash-2"
                color="neutral"
                variant="ghost"
                :aria-label="`Sterge de la favorite: ${item.product.name}`"
                class="-mt-2 -mr-2 size-11 shrink-0 justify-center text-muted hover:text-highlighted"
                @click="removeFromFavorites(item.id)"
              />
            </div>
            <div class="mt-2 flex items-end justify-between gap-3">
              <div>
                <p class="flex items-center gap-1.5 text-xs text-default">
                  <span
                    class="size-2 shrink-0 rounded-full"
                    :class="item.product.stock > 0 ? 'bg-green-600' : 'bg-red-600'"
                    aria-hidden="true"
                  />
                  {{ item.product.stock > 0 ? 'Disponibil' : 'Indisponibil' }}
                </p>
                <p class="mt-1 font-bold text-highlighted tabular-nums">
                  {{ formatAmount(item.product.price) }}&nbsp;lei
                </p>
              </div>
              <UButton
                icon="i-lucide-shopping-cart"
                :aria-label="`Adauga in cos: ${item.product.name}`"
                :disabled="cartLocked || item.product.stock <= 0"
                :loading="addingProductIds.has(item.product.id)"
                class="size-11 shrink-0 justify-center"
                @click="add(item.product)"
              />
            </div>
          </div>
        </li>
      </ul>
    </template>
  </USlideover>
</template>
