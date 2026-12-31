<script setup lang="ts">
// An address on the checkout (delivery, or the person on the invoice). A
// customer without saved addresses types it here, like Shopify's delivery
// section (the owner's primary target), and the page saves it to the account
// when the order is placed. With saved addresses, the picked one shows in a
// box with "Schimba", which opens the list; its "Adauga o adresa" brings back
// these fields.
import { vMaska } from 'maska/vue'
import type { SavedAddress } from '~~/shared/types/account'

export interface AddressValue {
  firstName: string
  lastName: string
  phone: string
  county: string | undefined
  city: string
  street: string
  postalCode: string
}

const {
  id: prefix,
  changeLabel,
  counties,
  saved = [],
  errors = {}
} = defineProps<{
  // prefix of the fields' names, unique on the page
  id: string
  // the "Schimba" button's name: which address it changes
  changeLabel: string
  counties: string[]
  saved?: SavedAddress[]
  errors?: Partial<Record<keyof AddressValue, string>>
}>()
const address = defineModel<AddressValue>({ required: true })
const choice = defineModel<number | 'new'>('choice', { required: true })
const emit = defineEmits<{ pick: [] }>()

const { cities, loadingCities } = useCityList(address)

const picked = computed(() => saved.find((a) => a.id === choice.value))
const pickedLines = computed(() => {
  const a = picked.value
  return a ? [`${a.firstName} ${a.lastName} · ${a.phone}`, a.street, `${a.city}, ${a.county}`] : []
})
</script>

<template>
  <div class="space-y-4">
    <CheckoutPicked
      v-if="picked"
      :lines="pickedLines"
      :label="changeLabel"
      @change="emit('pick')"
    />
    <template v-else>
      <div v-if="saved.length" class="-mt-1 flex items-center justify-between gap-3">
        <p class="text-sm font-semibold text-highlighted">Adresa noua</p>
        <button
          type="button"
          class="-my-3 min-h-11 text-sm text-primary underline underline-offset-2 hover:decoration-2"
          @click="emit('pick')"
        >
          Alege o adresa salvata
        </button>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField label="Prenume" :name="`${prefix}-prenume`" :error="errors.firstName" required>
          <UInput
            v-model="address.firstName"
            aria-required="true"
            size="xl"
            class="w-full"
            autocomplete="given-name"
          />
        </UFormField>
        <UFormField label="Nume" :name="`${prefix}-nume`" :error="errors.lastName" required>
          <UInput
            v-model="address.lastName"
            aria-required="true"
            size="xl"
            class="w-full"
            autocomplete="family-name"
          />
        </UFormField>
        <UFormField
          label="Telefon"
          :name="`${prefix}-telefon`"
          :error="errors.phone"
          required
          class="sm:col-span-2"
        >
          <UInput
            v-model="address.phone"
            v-maska="'#### ### ###'"
            aria-required="true"
            type="tel"
            size="xl"
            class="w-full"
            autocomplete="tel"
            placeholder="07xx xxx xxx"
          />
        </UFormField>
        <UFormField label="Judet" :name="`${prefix}-judet`" :error="errors.county" required>
          <USelectMenu
            v-model="address.county"
            aria-required="true"
            :items="counties"
            placeholder="Alege judetul"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Localitate" :name="`${prefix}-localitate`" :error="errors.city" required>
          <USelectMenu
            v-model="address.city"
            aria-required="true"
            :items="cities"
            placeholder="Alege localitatea"
            size="xl"
            class="w-full"
            :disabled="!address.county || loadingCities"
            :loading="loadingCities"
          />
        </UFormField>
      </div>
      <div class="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <UFormField
          label="Strada si numar"
          :name="`${prefix}-strada`"
          :error="errors.street"
          required
        >
          <UInput
            v-model="address.street"
            aria-required="true"
            size="xl"
            class="w-full"
            autocomplete="street-address"
            placeholder="Strada, numar, bloc, scara, etaj, apartament"
          />
        </UFormField>
        <UFormField label="Cod postal" :name="`${prefix}-cod`" :error="errors.postalCode">
          <UInput
            v-model="address.postalCode"
            size="xl"
            class="w-full"
            autocomplete="postal-code"
            inputmode="numeric"
          />
        </UFormField>
      </div>
      <p class="flex items-start gap-2 text-sm text-muted">
        <UIcon name="i-lucide-bookmark" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Adresa va fi salvata in contul tau pentru comenzile urmatoare.
      </p>
    </template>
  </div>
</template>
