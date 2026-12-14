<script setup lang="ts">
import { computed, ref } from 'vue'
import { NuxtLink } from '#components'
import { shippingMethodLabel, paymentMethodLabel } from '~~/shared/constants/order'
import { formatAmount, formatShopDateTime, formatShopLongDate } from '~~/shared/utils/format'
import { cartAddFailureText } from '~~/shared/utils/cart'
import { fetchFailure } from '~~/shared/utils/fetchFailure'
import { requestLimit } from '~~/shared/utils/requestLimit'
import type { InternalApi } from 'nitropack/types'
import type { BillingAddressSnapshot, ShippingAddressSnapshot } from '~~/shared/types/account'

definePageMeta({
  layout: 'account',
  middleware: ['authenticated']
})

const { data: userOrders, refresh: refreshOrders } = await useFetch('/api/user/orders')
// One order of GET /api/user/orders, with its lines.
type UserOrder = NonNullable<typeof userOrders.value>[number]
// One product of an order as it is today (reorder.get.ts).
type ReorderLine = InternalApi['/api/user/orders/:id/reorder']['get']['lines'][number]
const { changeCart, whenCartIsIdle, cartItems } = useCart()
const toast = useToast()

const statusLabel = ORDER_STATUS_LABEL
const lei = (value: number) => `${formatAmount(value)}\u00a0lei`
const CARD_LINE_LIMIT = 4

const isOrderModalOpen = ref(false)
const selectedOrder = ref<UserOrder | null>(null)
const parsedShippingAddress = ref<ShippingAddressSnapshot>({})
const parsedBillingAddress = ref<BillingAddressSnapshot>({})
const isCancelLoading = ref(false)
const reorderingOrderId = ref<number | null>(null)
const reorderOrderId = ref<number | null>(null)
const isReorderSaving = ref(false)
const isReorderReviewOpen = ref(false)
const reviewLines = ref<ReorderLine[]>([])
const chosenProducts = ref(new Set<number>())
const noneAvailable = computed(() => reviewLines.value.every((line) => !line.available))

// A photo that fails to load shows the placeholder instead.
const brokenImages = ref(new Set<string>())
function markBroken(src: string | null) {
  if (src) brokenImages.value.add(src)
}

function openOrderDetails(order: UserOrder) {
  selectedOrder.value = order

  try {
    parsedShippingAddress.value = JSON.parse(order.shippingAddressSnapshot || '{}')
  } catch {
    parsedShippingAddress.value = {}
  }

  try {
    parsedBillingAddress.value = JSON.parse(order.billingAddressSnapshot || '{}')
  } catch {
    parsedBillingAddress.value = {}
  }

  isOrderModalOpen.value = true
}

async function cancelOrder() {
  if (!selectedOrder.value) return
  isCancelLoading.value = true
  try {
    await $fetch(`/api/user/orders/${selectedOrder.value.id}`, { method: 'PATCH' })
    await refreshOrders()
    selectedOrder.value = { ...selectedOrder.value, status: 'cancelled' }
    toast.add({ title: 'Comanda a fost anulata', color: 'success' })
  } catch (err) {
    toast.add({
      title: 'Eroare la anularea comenzii',
      description: fetchFailure(err).message,
      color: 'error'
    })
    // The order may have been confirmed in the meantime: show its current status.
    await refreshOrders()
    const current = userOrders.value?.find((o) => o.id === selectedOrder.value?.id)
    if (current) selectedOrder.value = { ...selectedOrder.value, status: current.status }
  } finally {
    isCancelLoading.value = false
  }
}

// "Comanda din nou" opens a window with the order's products as they are
// today (reorder.get.ts): the ones in stock start ticked, and the ones out of
// stock come first and can't be ticked. Works directly from an order card or
// from inside the order details modal.
async function orderAgain(order: UserOrder | null) {
  if (!order?.items?.length || reorderingOrderId.value !== null) return
  const fromModal = isOrderModalOpen.value
  reorderingOrderId.value = order.id
  let lines: ReorderLine[]
  try {
    const list = await $fetch(`/api/user/orders/${order.id}/reorder`, {
      signal: requestLimit()
    })
    lines = list.lines
  } catch (e) {
    toast.add({
      title: 'Eroare la incarcarea produselor',
      description: fetchFailure(e).message,
      color: 'error'
    })
    return
  } finally {
    reorderingOrderId.value = null
  }

  // Stop if the customer closed/switched the details modal while the list was
  // on its way, or opened another order's details modal after clicking a card.
  if (
    fromModal
      ? !isOrderModalOpen.value || selectedOrder.value?.id !== order.id
      : isOrderModalOpen.value
  )
    return

  reorderOrderId.value = order.id
  reviewLines.value = lines
  chosenProducts.value = new Set(lines.filter((l) => l.available).map((l) => l.productId))
  matchOrderWindowHeight()
  isReorderReviewOpen.value = true
}

// When opened over the order details modal, match its height so the reorder
// window covers it cleanly; otherwise size naturally to its content.
function matchOrderWindowHeight() {
  const behind = document.querySelector('.order-details-window')
  const root = document.documentElement.style
  if (behind)
    root.setProperty('--order-window-height', `${behind.getBoundingClientRect().height}px`)
  else root.removeProperty('--order-window-height')
}

function chooseProduct(productId: number, chosen: boolean | 'indeterminate') {
  const next = new Set(chosenProducts.value)
  if (chosen === true) next.add(productId)
  else next.delete(productId)
  chosenProducts.value = next
}

async function addChosenProducts(replace: boolean) {
  if (reorderOrderId.value === null || isReorderSaving.value) return
  isReorderSaving.value = true
  try {
    const orderId = reorderOrderId.value
    const productIds = [...chosenProducts.value]
    const { added, skipped } = await changeCart(() =>
      $fetch(`/api/user/orders/${orderId}/reorder`, {
        method: 'POST',
        body: { replace, productIds },
        signal: requestLimit()
      })
    )

    if (added === 0) {
      toast.add({
        title: 'Produsele nu sunt disponibile',
        description: skipped.join(', '),
        color: 'error'
      })
    } else if (skipped.length) {
      toast.add({
        title: 'Unele produse nu sunt disponibile',
        description: `Sarite: ${skipped.join(', ')}`,
        color: 'warning'
      })
    } else {
      toast.add({
        title: replace ? 'Cosul a fost inlocuit' : 'Produsele au fost adaugate in cos',
        color: 'success'
      })
    }
  } catch (e) {
    toast.add({
      title: 'Eroare la adaugarea in cos',
      description: cartAddFailureText(e),
      color: 'error'
    })
  } finally {
    await whenCartIsIdle()
    isReorderSaving.value = false
    isReorderReviewOpen.value = false
  }
}

function statusPillClass(status: string) {
  return status === 'cancelled'
    ? 'border-error/30 bg-white text-error'
    : 'border-accented bg-white text-highlighted'
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-baseline justify-between gap-4">
      <h2 class="text-xl font-semibold text-highlighted">Comenzile tale</h2>
      <span v-if="userOrders?.length" class="text-sm text-muted">
        {{ userOrders.length }} {{ userOrders.length === 1 ? 'comanda' : 'comenzi' }}
      </span>
    </div>

    <div
      v-if="!userOrders || userOrders.length === 0"
      class="border-y border-default py-12 text-center text-sm text-muted"
    >
      <p>Nu ai nicio comanda plasata momentan.</p>
      <UButton :to="{ name: 'c' }" color="neutral" variant="outline" class="mt-4 min-h-11 bg-white">
        Vezi produsele
      </UButton>
    </div>

    <div v-else class="space-y-5">
      <article
        v-for="order in userOrders"
        :key="order.id"
        class="overflow-hidden rounded-sm border border-default bg-white"
      >
        <!-- Raised metadata header bar -->
        <div
          class="flex flex-wrap items-center justify-between gap-4 border-b border-default bg-elevated px-5 py-3 text-xs"
        >
          <div class="flex flex-wrap gap-x-6 gap-y-2">
            <div>
              <span class="block text-toned">Comanda</span>
              <span class="font-mono text-sm font-bold text-highlighted" translate="no"
                >#{{ order.orderNumber }}</span
              >
            </div>
            <div>
              <span class="block text-toned">Plasata pe</span>
              <span class="text-sm text-highlighted">{{
                formatShopLongDate(order.createdAt)
              }}</span>
            </div>
            <div>
              <span class="block text-toned">Total</span>
              <span class="text-sm font-bold text-highlighted tabular-nums">{{
                lei(order.total)
              }}</span>
            </div>
          </div>
          <span
            class="rounded-full border px-3 py-1 text-xs font-semibold"
            :class="statusPillClass(order.status)"
          >
            {{ statusLabel[order.status] ?? order.status }}
          </span>
        </div>

        <!-- Inline order lines (first 4 shown, full list in Detalii comanda) -->
        <div class="p-5">
          <ul class="divide-y divide-default">
            <li
              v-for="item in order.items.slice(0, CARD_LINE_LIMIT)"
              :key="item.id"
              class="flex items-center gap-4 py-3 first:pt-0 last:pb-0"
            >
              <component
                :is="item.link ? NuxtLink : 'div'"
                :to="item.link ?? undefined"
                class="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-default bg-white p-1"
              >
                <NuxtImg
                  v-if="item.image && !brokenImages.has(item.image)"
                  :src="item.image"
                  :alt="item.name"
                  width="56"
                  height="56"
                  loading="lazy"
                  class="max-h-full max-w-full object-contain"
                  @error="markBroken(item.image)"
                />
                <UIcon v-else name="i-lucide-image" class="size-5 text-dimmed" aria-hidden="true" />
              </component>

              <div class="min-w-0 flex-1">
                <NuxtLink
                  v-if="item.link"
                  :to="item.link"
                  class="line-clamp-1 text-sm font-medium text-highlighted hover:underline"
                >
                  {{ item.name }}
                </NuxtLink>
                <p v-else class="line-clamp-1 text-sm font-medium text-highlighted">
                  {{ item.name }}
                </p>
                <p class="text-xs text-muted">Cantitate: {{ item.quantity }}</p>
              </div>

              <p class="shrink-0 text-sm font-semibold text-highlighted tabular-nums">
                {{ lei(item.lineTotal) }}
              </p>
            </li>
          </ul>

          <p v-if="order.items.length > CARD_LINE_LIMIT" class="mt-3 text-xs text-muted">
            si inca {{ order.items.length - CARD_LINE_LIMIT }}
            {{ order.items.length - CARD_LINE_LIMIT === 1 ? 'produs' : 'produse' }}
          </p>

          <div
            class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-default pt-4"
          >
            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-download"
              class="min-h-11 px-2"
              :to="`/api/user/orders/${order.id}/proforma`"
              external
              download
            >
              Descarca proforma
            </UButton>
            <div class="flex flex-wrap gap-2">
              <UButton
                color="neutral"
                variant="outline"
                icon="i-lucide-rotate-ccw"
                class="min-h-11"
                :loading="reorderingOrderId === order.id"
                :disabled="reorderingOrderId !== null"
                @click="orderAgain(order)"
              >
                Comanda din nou
              </UButton>
              <UButton
                color="neutral"
                variant="outline"
                class="min-h-11"
                @click="openOrderDetails(order)"
              >
                Detalii comanda
              </UButton>
            </div>
          </div>
        </div>
      </article>
    </div>

    <!-- Order Details Modal -->
    <UModal
      v-model:open="isOrderModalOpen"
      title="Detalii comanda"
      :ui="{ content: 'order-details-window rounded-sm shadow-none sm:max-w-3xl' }"
    >
      <template #body>
        <div v-if="selectedOrder" class="space-y-6 px-1">
          <div
            class="flex flex-wrap items-center justify-between gap-3 border-b border-default pb-4"
          >
            <div>
              <h3 class="font-mono text-xl font-bold text-highlighted" translate="no">
                #{{ selectedOrder.orderNumber }}
              </h3>
              <p class="mt-0.5 text-sm text-muted">
                Plasata pe {{ formatShopDateTime(selectedOrder.createdAt) }}
              </p>
            </div>
            <span
              class="rounded-full border px-3 py-1 text-xs font-semibold"
              :class="statusPillClass(selectedOrder.status)"
            >
              {{ statusLabel[selectedOrder.status] ?? selectedOrder.status }}
            </span>
          </div>

          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div class="rounded-sm border border-default p-4">
              <div class="flex items-center justify-between gap-2">
                <h4 class="flex items-center gap-1.5 text-sm font-semibold text-highlighted">
                  <UIcon name="i-lucide-truck" class="size-4 text-muted" aria-hidden="true" />
                  Livrare
                </h4>
                <span class="text-xs font-medium text-muted">{{
                  shippingMethodLabel(selectedOrder.shippingMethod)
                }}</span>
              </div>

              <div class="mt-2 text-sm">
                <template v-if="selectedOrder.shippingMethod === 'courier'">
                  <p class="font-medium text-highlighted">
                    {{ parsedShippingAddress.firstName }} {{ parsedShippingAddress.lastName }} ·
                    {{ parsedShippingAddress.phone }}
                  </p>
                  <p class="mt-1 text-default">
                    {{ parsedShippingAddress.street }}, {{ parsedShippingAddress.city }},
                    {{ parsedShippingAddress.county }}
                  </p>
                </template>
                <template v-else>
                  <p class="text-default">
                    <span>Comanda poate fi ridicata de la </span>
                    <NuxtLink
                      :to="{ name: 'about', hash: '#locatie' }"
                      class="font-medium text-primary hover:underline"
                      >sediul nostru</NuxtLink
                    >
                    <span>. Vei primi un email cand este gata de ridicare.</span>
                  </p>
                </template>
              </div>
            </div>

            <div class="rounded-sm border border-default p-4">
              <div class="flex items-center justify-between gap-2">
                <h4 class="flex items-center gap-1.5 text-sm font-semibold text-highlighted">
                  <UIcon
                    name="i-lucide-receipt-text"
                    class="size-4 text-muted"
                    aria-hidden="true"
                  />
                  Plata si facturare
                </h4>
                <span class="text-xs font-medium text-muted">{{
                  paymentMethodLabel(selectedOrder.paymentMethod)
                }}</span>
              </div>

              <div class="mt-2 text-sm">
                <template v-if="parsedBillingAddress.companyName">
                  <p class="font-medium text-highlighted">
                    {{ parsedBillingAddress.companyName }} ·
                    <span class="font-mono text-xs" translate="no"
                      >{{ parsedBillingAddress.hasRo ? 'RO' : ''
                      }}{{ parsedBillingAddress.cui }}</span
                    >
                  </p>
                  <p v-if="parsedBillingAddress.onrc" class="mt-1 text-xs text-muted">
                    Reg. Com.: <span translate="no">{{ parsedBillingAddress.onrc }}</span>
                  </p>
                  <p class="mt-1 text-default">
                    {{ parsedBillingAddress.street }}, {{ parsedBillingAddress.city }},
                    {{ parsedBillingAddress.county }}
                  </p>
                </template>
                <template v-else-if="parsedBillingAddress.firstName">
                  <p class="font-medium text-highlighted">
                    {{ parsedBillingAddress.firstName }} {{ parsedBillingAddress.lastName }} ·
                    {{ parsedBillingAddress.phone }}
                  </p>
                  <p class="mt-1 text-default">
                    {{ parsedBillingAddress.street }}, {{ parsedBillingAddress.city }},
                    {{ parsedBillingAddress.county }}
                  </p>
                </template>
                <template v-else-if="selectedOrder.user">
                  <p class="font-medium text-highlighted">
                    {{ selectedOrder.user.firstName }} {{ selectedOrder.user.lastName
                    }}<template v-if="selectedOrder.user.phone">
                      · {{ selectedOrder.user.phone }}</template
                    >
                  </p>
                </template>
              </div>
            </div>
          </div>

          <div class="space-y-3">
            <h4 class="text-sm font-semibold text-highlighted">Produse comandate</h4>
            <ul class="divide-y divide-default">
              <li
                v-for="item in selectedOrder.items"
                :key="item.id"
                class="flex items-center gap-4 py-3"
              >
                <div
                  class="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-default bg-white p-1"
                >
                  <img
                    v-if="item.image && !brokenImages.has(item.image)"
                    :src="item.image"
                    :alt="item.name"
                    width="56"
                    height="56"
                    loading="lazy"
                    class="max-h-full max-w-full object-contain"
                    @error="markBroken(item.image)"
                  />
                  <UIcon
                    v-else
                    name="i-lucide-image"
                    class="size-5 text-dimmed"
                    aria-hidden="true"
                  />
                </div>
                <div class="min-w-0 flex-1">
                  <NuxtLink
                    v-if="item.link"
                    :to="item.link"
                    class="line-clamp-2 text-sm font-medium text-highlighted hover:underline"
                  >
                    {{ item.name }}
                  </NuxtLink>
                  <p v-else class="line-clamp-2 text-sm font-medium text-highlighted">
                    {{ item.name }}
                  </p>
                  <p class="text-xs text-muted">Cantitate: {{ item.quantity }}</p>
                </div>
                <p class="shrink-0 text-sm font-bold text-highlighted tabular-nums">
                  {{ lei(item.lineTotal) }}
                </p>
              </li>
            </ul>
          </div>

          <div class="space-y-1.5 border-t border-default pt-4 text-sm">
            <div class="flex items-center justify-between">
              <span class="text-muted">Subtotal</span>
              <span class="font-medium text-highlighted tabular-nums">
                {{ lei(selectedOrder.total - selectedOrder.shippingCost) }}
              </span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-muted">Livrare</span>
              <span class="font-medium text-highlighted tabular-nums">
                {{
                  selectedOrder.shippingCost === 0 ? 'Gratuita' : lei(selectedOrder.shippingCost)
                }}
              </span>
            </div>
            <div class="flex items-center justify-between pt-1 text-base">
              <span class="font-bold text-highlighted">Total</span>
              <span class="text-lg font-bold text-highlighted tabular-nums">
                {{ lei(selectedOrder.total) }}
              </span>
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex flex-col gap-2 sm:flex-row">
              <UButton
                icon="i-lucide-download"
                color="neutral"
                size="lg"
                variant="outline"
                class="min-h-11 flex-1 justify-center"
                :to="`/api/user/orders/${selectedOrder.id}/proforma`"
                external
                download
              >
                Descarca proforma
              </UButton>
              <UButton
                icon="i-lucide-rotate-ccw"
                color="neutral"
                size="lg"
                variant="outline"
                class="min-h-11 flex-1 justify-center"
                :loading="reorderingOrderId === selectedOrder.id"
                :disabled="reorderingOrderId !== null"
                @click="orderAgain(selectedOrder)"
              >
                Comanda din nou
              </UButton>
            </div>
            <UButton
              v-if="selectedOrder.status === 'processing'"
              color="error"
              size="lg"
              variant="outline"
              class="min-h-11 justify-center"
              :loading="isCancelLoading"
              @click="cancelOrder"
            >
              Anuleaza comanda
            </UButton>
          </div>
        </div>
      </template>
    </UModal>

    <!-- Reorder Review Modal -->
    <UModal
      v-model:open="isReorderReviewOpen"
      title="Comanda din nou"
      :ui="{ content: 'h-(--order-window-height) rounded-sm sm:max-w-3xl' }"
    >
      <template #body>
        <p v-if="noneAvailable" class="mb-4 text-sm text-default">
          Niciun produs din aceasta comanda nu mai este in stoc.
        </p>
        <div class="divide-y divide-default">
          <UCheckbox
            v-for="line in reviewLines"
            :key="line.productId"
            :model-value="chosenProducts.has(line.productId)"
            :disabled="!line.available"
            class="py-3"
            :ui="{ root: 'items-center', wrapper: 'min-w-0 flex-1' }"
            @update:model-value="chooseProduct(line.productId, $event)"
          >
            <template #label>
              <span class="flex items-center gap-3">
                <span
                  class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-default bg-white p-1"
                >
                  <img
                    v-if="line.image && !brokenImages.has(line.image)"
                    :src="line.image"
                    alt=""
                    width="48"
                    height="48"
                    loading="lazy"
                    class="max-h-full max-w-full object-contain"
                    @error="markBroken(line.image)"
                  />
                  <UIcon
                    v-else
                    name="i-lucide-image"
                    class="size-5 text-dimmed"
                    aria-hidden="true"
                  />
                </span>
                <span class="flex min-w-0 flex-1 flex-col">
                  <span class="line-clamp-2 font-medium text-highlighted">{{ line.name }}</span>
                  <span class="text-sm font-normal text-muted tabular-nums">
                    Cantitate: {{ line.quantity
                    }}<template v-if="line.price !== null">
                      · {{ lei(line.price) }} / buc.</template
                    >
                  </span>
                  <span v-if="!line.available" class="text-sm font-medium text-error">
                    Stoc epuizat
                  </span>
                </span>
              </span>
            </template>
          </UCheckbox>
        </div>
      </template>
      <template v-if="!noneAvailable" #footer>
        <div class="flex w-full flex-col gap-2">
          <p v-if="cartItems.length > 0" class="text-sm text-default">
            Cosul tau contine deja produse. Cum vrei sa adaugi produsele din aceasta comanda?
          </p>
          <div class="flex w-full flex-col gap-2 sm:flex-row">
            <UButton
              v-if="cartItems.length > 0"
              color="error"
              variant="outline"
              size="lg"
              class="min-h-11 flex-1 justify-center"
              :loading="isReorderSaving"
              :disabled="chosenProducts.size === 0"
              @click="addChosenProducts(true)"
            >
              Inlocuieste cosul
            </UButton>
            <UButton
              color="primary"
              variant="solid"
              size="lg"
              class="min-h-11 flex-1 justify-center"
              :loading="isReorderSaving"
              :disabled="chosenProducts.size === 0"
              @click="addChosenProducts(false)"
            >
              {{ cartItems.length > 0 ? 'Adauga la cos' : 'Adauga in cos' }}
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
