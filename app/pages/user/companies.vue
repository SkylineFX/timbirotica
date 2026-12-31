<script setup lang="ts">
import { ref, computed } from 'vue'

definePageMeta({
  layout: 'account',
  middleware: ['authenticated']
})

const toast = useToast()
const { data: userBillingAddresses, refresh: refreshBillingAddresses } = await useFetch(
  '/api/user/billing-addresses'
)

const isBillingModalOpen = ref(false)
const billingModalMode = ref<'add' | 'edit'>('add')
const currentBillingId = ref<number | null>(null)

function openAddBilling() {
  billingModalMode.value = 'add'
  currentBillingId.value = null
  isBillingModalOpen.value = true
}

function openEditBilling(addr: { id: number }) {
  billingModalMode.value = 'edit'
  currentBillingId.value = addr.id
  isBillingModalOpen.value = true
}

const currentBilling = computed(() => {
  return userBillingAddresses.value?.find((a) => a.id === currentBillingId.value) || null
})

async function removeBilling(id: number) {
  if (!confirm('Sigur vrei sa stergi aceasta companie?')) return
  try {
    await $fetch(`/api/user/billing-addresses/${id}`, { method: 'DELETE' })
    toast.add({ title: 'Companie stearsa', color: 'success' })
  } catch {
    toast.add({
      title: 'Eroare la stergerea companiei',
      description: 'Te rugam sa incerci din nou.',
      color: 'error'
    })
  }
  await refreshBillingAddresses()
}

async function handleBillingSaved() {
  await refreshBillingAddresses()
  isBillingModalOpen.value = false
}
</script>

<template>
  <div class="flex flex-1 flex-col space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h2 class="text-xl font-semibold text-highlighted">Companiile tale</h2>
      <UButton icon="i-lucide-plus" class="min-h-11" @click="openAddBilling">
        Adauga companie
      </UButton>
    </div>

    <div
      v-if="!userBillingAddresses || userBillingAddresses.length === 0"
      class="border-y border-default py-12 text-center text-sm text-muted"
    >
      Nu ai nicio companie salvata in cont.
    </div>

    <ul v-else class="divide-y divide-default border-y border-default">
      <li
        v-for="addr in userBillingAddresses"
        :key="addr.id"
        class="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="font-semibold text-highlighted">{{ addr.companyName }}</p>
            <span class="font-mono text-xs text-muted" translate="no">
              {{ addr.hasRo ? 'RO' : '' }}{{ addr.cui }}
            </span>
            <span
              v-if="addr.isDefaultBilling"
              class="rounded-full border border-default bg-elevated px-2.5 py-0.5 text-xs font-medium text-highlighted"
            >
              Implicita
            </span>
          </div>
          <p class="mt-1 text-sm text-default">
            {{ addr.street }} · {{ addr.city }}, {{ addr.county }}
          </p>
          <p v-if="addr.onrc || addr.phone" class="mt-0.5 text-xs text-muted">
            <template v-if="addr.onrc">
              Reg. Com.: <span translate="no">{{ addr.onrc }}</span>
            </template>
            <template v-if="addr.onrc && addr.phone"> · </template>
            <template v-if="addr.phone">{{ addr.phone }}</template>
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <UButton
            color="neutral"
            variant="outline"
            class="min-h-11 bg-white"
            @click="openEditBilling(addr)"
          >
            Editeaza
          </UButton>
          <UButton
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            :aria-label="`Sterge compania ${addr.companyName}`"
            class="size-11 justify-center"
            @click="removeBilling(addr.id)"
          />
        </div>
      </li>
    </ul>

    <UModal
      v-model:open="isBillingModalOpen"
      :title="billingModalMode === 'add' ? 'Adauga companie noua' : 'Editeaza datele companiei'"
      :ui="{ content: 'sm:max-w-xl' }"
    >
      <template #body>
        <BillingAddressForm
          :key="billingModalMode === 'edit' ? `edit-${currentBillingId}` : 'add'"
          :address="billingModalMode === 'edit' ? currentBilling : null"
          @saved="handleBillingSaved"
        />
      </template>
    </UModal>
  </div>
</template>
