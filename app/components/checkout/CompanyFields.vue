<script setup lang="ts">
// The company on the invoice, typed on the checkout like the address
// (CheckoutAddressFields), or a saved one in a box with "Schimba". Bank and
// IBAN stay on the account's company page: the proforma doesn't need them.
// The page saves a typed company to the account when the order is placed.
import { vMaska } from 'maska/vue'
import type { SavedBillingAddress } from '~~/shared/types/account'

export interface CompanyValue {
  companyName: string
  cui: string
  hasRo: boolean
  onrc: string
  phone: string
  county: string | undefined
  city: string
  street: string
}

const {
  counties,
  saved = [],
  errors = {}
} = defineProps<{
  counties: string[]
  saved?: SavedBillingAddress[]
  errors?: Partial<Record<keyof CompanyValue, string>>
}>()
const company = defineModel<CompanyValue>({ required: true })
const choice = defineModel<number | 'new'>('choice', { required: true })
const emit = defineEmits<{ pick: [] }>()

const { cities, loadingCities } = useCityList(company)

const picked = computed(() => saved.find((c) => c.id === choice.value))
const pickedLines = computed(() => {
  const c = picked.value
  return c
    ? [
        `${c.companyName} · ${c.hasRo ? 'RO' : ''}${c.cui}`,
        ...(c.onrc ? [`Reg. Com. ${c.onrc}`] : []),
        `${c.street}, ${c.city}, ${c.county}`
      ]
    : []
})
</script>

<template>
  <div class="space-y-4">
    <CheckoutPicked
      v-if="picked"
      :lines="pickedLines"
      label="Schimba firma de pe factura"
      @change="emit('pick')"
    />
    <template v-else>
      <div v-if="saved.length" class="-mt-1 flex items-center justify-between gap-3">
        <p class="text-sm font-semibold text-highlighted">Firma noua</p>
        <button
          type="button"
          class="-my-3 min-h-11 text-sm text-primary underline underline-offset-2 hover:decoration-2"
          @click="emit('pick')"
        >
          Alege o firma salvata
        </button>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField
          label="Denumirea firmei"
          name="firma-nume"
          :error="errors.companyName"
          required
          class="sm:col-span-2"
        >
          <UInput
            v-model="company.companyName"
            aria-required="true"
            size="xl"
            class="w-full"
            autocomplete="organization"
          />
        </UFormField>
        <div>
          <UFormField label="CUI" name="firma-cui" :error="errors.cui" required>
            <UInput
              v-model="company.cui"
              aria-required="true"
              size="xl"
              class="w-full"
              inputmode="numeric"
            />
          </UFormField>
          <UCheckbox v-model="company.hasRo" label="Platitor de TVA (RO)" class="mt-2" />
        </div>
        <UFormField label="Nr. Reg. Com." name="firma-onrc" :error="errors.onrc" hint="Optional">
          <UInput v-model="company.onrc" size="xl" class="w-full" placeholder="J40/1234/2020" />
        </UFormField>
        <UFormField
          label="Telefon"
          name="firma-telefon"
          :error="errors.phone"
          required
          class="sm:col-span-2"
        >
          <UInput
            v-model="company.phone"
            v-maska="'#### ### ###'"
            aria-required="true"
            type="tel"
            size="xl"
            class="w-full"
            autocomplete="tel"
            placeholder="07xx xxx xxx"
          />
        </UFormField>
        <UFormField label="Judet" name="firma-judet" :error="errors.county" required>
          <USelectMenu
            v-model="company.county"
            aria-required="true"
            :items="counties"
            placeholder="Alege judetul"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Localitate" name="firma-localitate" :error="errors.city" required>
          <USelectMenu
            v-model="company.city"
            aria-required="true"
            :items="cities"
            placeholder="Alege localitatea"
            size="xl"
            class="w-full"
            :disabled="!company.county || loadingCities"
            :loading="loadingCities"
          />
        </UFormField>
        <UFormField
          label="Adresa sediului"
          name="firma-strada"
          :error="errors.street"
          required
          class="sm:col-span-2"
        >
          <UInput
            v-model="company.street"
            aria-required="true"
            size="xl"
            class="w-full"
            placeholder="Strada, numar, bloc, etaj"
          />
        </UFormField>
      </div>
      <p class="flex items-start gap-2 text-sm text-muted">
        <UIcon name="i-lucide-bookmark" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Firma va fi salvata in contul tau pentru comenzile urmatoare.
      </p>
    </template>
  </div>
</template>
