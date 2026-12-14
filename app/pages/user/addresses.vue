<script setup lang="ts">
import { ref, computed } from 'vue'

definePageMeta({
  layout: 'account',
  middleware: ['authenticated']
})

type Address = {
  id: number
  firstName: string
  lastName: string
  phone: string
  county: string
  city: string
  street: string
  postalCode?: string | null
  isDefaultShipping: boolean | null
}

const toast = useToast()
const { data: userAddresses, refresh: refreshAddresses } = await useFetch('/api/user/addresses')

const isAddressModalOpen = ref(false)
const modalMode = ref<'add' | 'edit'>('add')
const currentAddressId = ref<number | null>(null)

function openAddAddress() {
  modalMode.value = 'add'
  currentAddressId.value = null
  isAddressModalOpen.value = true
}

function openEditAddress(addr: Address) {
  modalMode.value = 'edit'
  currentAddressId.value = addr.id
  isAddressModalOpen.value = true
}

const currentAddress = computed(() => {
  return (
    (userAddresses.value as Address[])?.find((a: Address) => a.id === currentAddressId.value) ||
    null
  )
})

async function removeAddress(id: number) {
  if (!confirm('Sigur vrei sa stergi aceasta adresa?')) return
  try {
    await $fetch(`/api/user/addresses/${id}`, { method: 'DELETE' })
    toast.add({ title: 'Adresa stearsa', color: 'success' })
  } catch {
    toast.add({
      title: 'Eroare la stergerea adresei',
      description: 'Te rugam sa incerci din nou.',
      color: 'error'
    })
  }
  await refreshAddresses()
}

async function handleAddressSaved() {
  await refreshAddresses()
  isAddressModalOpen.value = false
}
</script>

<template>
  <div class="flex flex-1 flex-col space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h2 class="text-xl font-semibold text-highlighted">Adresele tale</h2>
      <UButton icon="i-lucide-plus" class="min-h-11" @click="openAddAddress">
        Adauga adresa
      </UButton>
    </div>

    <div
      v-if="!userAddresses || userAddresses.length === 0"
      class="border-y border-default py-12 text-center text-sm text-muted"
    >
      Nu ai nicio adresa salvata in cont.
    </div>

    <ul v-else class="divide-y divide-default border-y border-default">
      <li
        v-for="addr in userAddresses"
        :key="addr.id"
        class="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="font-semibold text-highlighted">{{ addr.firstName }} {{ addr.lastName }}</p>
            <span
              v-if="addr.isDefaultShipping"
              class="rounded-full border border-default bg-elevated px-2.5 py-0.5 text-xs font-medium text-highlighted"
            >
              Implicita
            </span>
          </div>
          <p class="mt-1 text-sm text-default">
            {{ addr.street }} · {{ addr.city }}, {{ addr.county
            }}<template v-if="addr.postalCode"> ({{ addr.postalCode }})</template>
          </p>
          <p v-if="addr.phone" class="mt-0.5 text-xs text-muted">{{ addr.phone }}</p>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <UButton
            color="neutral"
            variant="outline"
            class="min-h-11 bg-white"
            @click="openEditAddress(addr)"
          >
            Editeaza
          </UButton>
          <UButton
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            :aria-label="`Sterge adresa ${addr.street}`"
            class="size-11 justify-center"
            @click="removeAddress(addr.id)"
          />
        </div>
      </li>
    </ul>

    <UModal
      v-model:open="isAddressModalOpen"
      :title="modalMode === 'add' ? 'Adauga adresa noua' : 'Editeaza adresa'"
      :ui="{ content: 'sm:max-w-xl' }"
    >
      <template #body>
        <AddressForm
          :key="modalMode === 'edit' ? `edit-${currentAddressId}` : 'add'"
          :address="modalMode === 'edit' ? currentAddress : null"
          @saved="handleAddressSaved"
        />
      </template>
    </UModal>
  </div>
</template>
