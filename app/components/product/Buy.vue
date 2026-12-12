<script setup lang="ts">
// The product page's price, stock and buy row: quantity, "Adauga in cos" and
// the favourites heart. The page owns the cart and favourites calls.
defineProps<{
  price: string
  netPrice: string
  available: boolean
  adding: boolean
  isFavorite: boolean
  max: number
}>()
const quantity = defineModel<number>('quantity', { required: true })
const emit = defineEmits<{ add: []; favorite: [] }>()
</script>

<template>
  <div>
    <p class="text-4xl leading-none font-bold text-highlighted tabular-nums">{{ price }}</p>
    <p class="mt-1.5 text-sm text-muted tabular-nums">{{ netPrice }} fara TVA</p>
    <p class="mt-3 flex items-center gap-1.5 text-sm text-default">
      <span
        class="size-2 shrink-0 rounded-full"
        :class="available ? 'bg-green-600' : 'bg-red-600'"
        aria-hidden="true"
      />
      {{ available ? 'Disponibil' : 'Indisponibil' }}
    </p>
    <div class="mt-5 flex gap-2">
      <UInputNumber
        v-model="quantity"
        :min="1"
        :max="max"
        size="xl"
        aria-label="Cantitate"
        color="neutral"
        :increment="{ color: 'neutral' }"
        :decrement="{ color: 'neutral' }"
        class="w-32 shrink-0"
        :ui="{ base: 'h-12' }"
        :disabled="!available"
      />
      <UButton
        size="xl"
        block
        icon="i-lucide-shopping-cart"
        :loading="adding"
        :disabled="!available"
        class="h-12 flex-1"
        @click="emit('add')"
        >Adauga in cos</UButton
      >
      <UButton
        size="xl"
        icon="i-lucide-heart"
        color="neutral"
        variant="outline"
        :aria-label="isFavorite ? 'Sterge de la favorite' : 'Adauga la favorite'"
        :aria-pressed="isFavorite"
        class="size-12 shrink-0 justify-center"
        :class="isFavorite ? 'bg-primary-50 text-primary' : 'bg-white'"
        @click="emit('favorite')"
      />
    </div>
  </div>
</template>
