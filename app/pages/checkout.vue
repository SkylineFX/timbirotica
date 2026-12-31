<script setup lang="ts">
// The checkout (redesign section 7, the owner's mockup v4): numbered parts on
// the left (Livrare, Adresa de livrare, Factura, Plata) and a summary column
// with the products, the total and the order button. On a phone the total and
// the button stay in a bar at the bottom.
// A customer without saved addresses types them on the page; they are saved
// to the account when the order is placed, and the order uses the saved ids,
// because the server never takes address data from the order itself.
import { useCart } from '~/composables/useCart'
import {
  amountToFreeShipping,
  COURIER_DELIVERY_DAYS,
  COURIER_SHIPPING_COST,
  getCourierShippingCost,
  type ShippingMethod,
  PICKUP_READY_DAYS
} from '~~/shared/constants/order'
import { addressFormSchema } from '~~/shared/schemas/address'
import { billingAddressSchema } from '~~/shared/schemas/billingAddress'
import type { SavedAddress, SavedBillingAddress } from '~~/shared/types/account'
import { sameCartQuantities } from '~~/shared/utils/cart'
import { checkoutOrderIds, neededPlaces } from '~~/shared/utils/checkoutPlaces'
import { newClientToken } from '~~/shared/utils/clientToken'
import { fetchFailure } from '~~/shared/utils/fetchFailure'
import { fieldErrors } from '~~/shared/utils/fieldErrors'
import { formatAmount, formatProductCount } from '~~/shared/utils/format'
import { fromBani, toBani, vatBreakdown } from '~~/shared/utils/money'
import type { AddressValue } from '~/components/checkout/AddressFields.vue'
import type { CompanyValue } from '~/components/checkout/CompanyFields.vue'
import type { SavedPlace } from '~/components/checkout/Picker.vue'

definePageMeta({
  middleware: ['authenticated']
})

// Cart integration
const { cartItems, total, changeCart, whenCartIsIdle, syncCart, cartLocked } = useCart()

// Always show the server's cart, because the order is built from it. Merge any
// guest products first: a tab that showed the guest view can hold products the
// server doesn't know about yet.
onMounted(() => {
  syncCart()
})

const { data: userAddresses } = await useFetch<SavedAddress[]>('/api/user/addresses')
const { data: userCompanies } = await useFetch<SavedBillingAddress[]>('/api/user/billing-addresses')
// The account's names and phone, to start a new address with.
const { data: userProfile } = await useFetch('/api/user')
// The counties for every address and company form on the page, loaded once.
const { data: counties } = await useFetch('/api/locations/counties', { key: 'counties' })
const countyNames = computed(() => counties.value?.map((c) => c.name) ?? [])
const {
  data: verificationStatus,
  error: verificationError,
  refresh: refreshVerification
} = await useFetch<{
  verified: boolean
}>('/api/auth/verification-status')

const toast = useToast()
const isEmailVerified = computed(() => !!verificationStatus.value?.verified)
const isResendingVerification = ref(false)
const resendCooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | null = null

function startCooldown(seconds: number) {
  resendCooldown.value = seconds
  if (cooldownTimer) clearInterval(cooldownTimer)
  cooldownTimer = setInterval(() => {
    resendCooldown.value -= 1
    if (resendCooldown.value <= 0 && cooldownTimer) {
      clearInterval(cooldownTimer)
      cooldownTimer = null
    }
  }, 1000)
}

onUnmounted(() => {
  if (cooldownTimer) clearInterval(cooldownTimer)
})

// "Trimis" on the button for the next 60 seconds says it worked.
async function resendVerificationEmail() {
  if (isResendingVerification.value || resendCooldown.value > 0) return
  isResendingVerification.value = true
  try {
    await $fetch('/api/auth/send-verification', { method: 'POST' })
    startCooldown(60)
  } catch (e) {
    const failure = fetchFailure(e)
    const retryAfter = failure.data.retryAfter
    if (failure.status === 429 && typeof retryAfter === 'number' && retryAfter) {
      startCooldown(retryAfter)
    }
    toast.add({
      title: 'Eroare',
      description: failure.message || 'Nu am putut trimite emailul. Incearca din nou.',
      color: 'error'
    })
  } finally {
    isResendingVerification.value = false
  }
}

// The link is often opened on a phone while this page stays open on a
// computer, so nothing here tells the page about it. Until the address is
// confirmed, check every 10 seconds while the page is visible, and when the
// customer comes back to it. The order then goes through without a reload.
const VERIFICATION_CHECK_MS = 10_000
let verificationTimer: ReturnType<typeof setInterval> | null = null

function checkVerification() {
  if (isEmailVerified.value || document.visibilityState !== 'visible') return
  // Signed out meanwhile: every check would fail.
  if (verificationError.value?.statusCode === 401) return
  // 'defer': a check that takes long isn't cancelled by the next one.
  refreshVerification({ dedupe: 'defer' })
}

function stopVerificationChecks() {
  if (verificationTimer) clearInterval(verificationTimer)
  verificationTimer = null
  document.removeEventListener('visibilitychange', checkVerification)
  window.removeEventListener('focus', checkVerification)
}

onMounted(() => {
  if (isEmailVerified.value) return
  verificationTimer = setInterval(checkVerification, VERIFICATION_CHECK_MS)
  document.addEventListener('visibilitychange', checkVerification)
  window.addEventListener('focus', checkVerification)
})
watch(isEmailVerified, (verified) => {
  if (verified) {
    stopVerificationChecks()
    if (problem.value?.kind === 'email') problem.value = null
  }
})
onUnmounted(stopVerificationChecks)

// ---- The choices

const deliveryMethod = ref<ShippingMethod>('courier')
const courier = computed(() => deliveryMethod.value === 'courier')
const invoice = ref<'person' | 'company'>('person')
// A person's invoice with courier: the delivery address, or another one.
const billingWhere = ref<'same' | 'other'>('same')
// Cash on delivery is turned off for now; the order still sends the method.
const paymentMethod = 'transfer'

// Each place is a saved id, or 'new' for the fields on the page. The default
// saved address and company are picked first.
const defaultAddressId = (): number | 'new' => {
  const list = userAddresses.value ?? []
  return (list.find((a) => a.isDefaultShipping) ?? list[0])?.id ?? 'new'
}
const defaultCompanyId = (): number | 'new' => {
  const list = userCompanies.value ?? []
  return (list.find((c) => c.isDefaultBilling) ?? list[0])?.id ?? 'new'
}
const emptyAddress = (): AddressValue => ({
  firstName: userProfile.value?.firstName ?? '',
  lastName: userProfile.value?.lastName ?? '',
  phone: userProfile.value?.phone ?? '',
  county: undefined,
  city: '',
  street: '',
  postalCode: ''
})
const emptyCompany = (): CompanyValue => ({
  companyName: '',
  cui: '',
  hasRo: true,
  onrc: '',
  phone: userProfile.value?.phone ?? '',
  county: undefined,
  city: '',
  street: ''
})

const deliveryChoice = ref<number | 'new'>(defaultAddressId())
const deliveryAddress = ref<AddressValue>(emptyAddress())
const billingChoice = ref<number | 'new'>(defaultAddressId())
const billingAddress = ref<AddressValue>(emptyAddress())
const companyChoice = ref<number | 'new'>(defaultCompanyId())
const company = ref<CompanyValue>(emptyCompany())

// ---- The saved places' list (the picker)

type PickerKey = 'delivery' | 'billing' | 'company'
// Kept after the list closes, so its title doesn't change on the way out.
const picker = ref<PickerKey>('delivery')
const pickerOpen = ref(false)
function openPicker(key: PickerKey) {
  picker.value = key
  pickerOpen.value = true
}
const addressPlaces = computed<SavedPlace[]>(() =>
  (userAddresses.value ?? []).map((a) => ({
    id: a.id,
    isDefault: !!a.isDefaultShipping,
    lines: [`${a.firstName} ${a.lastName} · ${a.phone}`, a.street, `${a.city}, ${a.county}`]
  }))
)
const companyPlaces = computed<SavedPlace[]>(() =>
  (userCompanies.value ?? []).map((c) => ({
    id: c.id,
    isDefault: !!c.isDefaultBilling,
    lines: [
      `${c.companyName} · ${c.hasRo ? 'RO' : ''}${c.cui}`,
      `${c.street}, ${c.city}, ${c.county}`
    ]
  }))
)
const pickedId = (choice: number | 'new') => (choice === 'new' ? 0 : choice)
const pickerProps = computed(() => {
  if (picker.value === 'company')
    return {
      title: 'Firma de pe factura',
      places: companyPlaces.value,
      picked: pickedId(companyChoice.value),
      addLabel: 'Adauga o firma',
      useLabel: 'Foloseste firma'
    }
  return {
    title: picker.value === 'billing' ? 'Adresa de facturare' : 'Adresa de livrare',
    places: addressPlaces.value,
    picked: pickedId(picker.value === 'billing' ? billingChoice.value : deliveryChoice.value),
    addLabel: 'Adauga o adresa',
    useLabel: 'Foloseste adresa'
  }
})
function usePlace(id: number) {
  if (picker.value === 'delivery') deliveryChoice.value = id
  else if (picker.value === 'billing') billingChoice.value = id
  else companyChoice.value = id
}
// "Adauga" brings the empty fields.
function addPlace() {
  if (picker.value === 'delivery') {
    deliveryChoice.value = 'new'
    deliveryAddress.value = emptyAddress()
  } else if (picker.value === 'billing') {
    billingChoice.value = 'new'
    billingAddress.value = emptyAddress()
  } else {
    companyChoice.value = 'new'
    company.value = emptyCompany()
  }
}

// ---- Totals

const lei = (amount: number) => `${formatAmount(amount)}\u00a0lei`
const courierShippingCost = computed(() => getCourierShippingCost(total.value))
const shippingCost = computed(() => (courier.value ? courierShippingCost.value : 0))
const finalTotal = computed(() => fromBani(toBani(total.value) + toBani(shippingCost.value)))
// The VAT included in the total, worked out per line like the proforma, so the
// two show the same amount.
const finalVat = computed(() =>
  fromBani(
    vatBreakdown(
      cartItems.value.map((item) => ({ price: item.product?.price || 0, quantity: item.quantity })),
      shippingCost.value
    ).vat
  )
)
const totals = computed(() => ({
  subtotal: lei(total.value),
  shippingLabel: courier.value ? 'Livrare prin curier' : 'Ridicare personala',
  shipping: shippingCost.value === 0 ? 'Gratuit' : lei(shippingCost.value),
  total: lei(finalTotal.value),
  vat: lei(finalVat.value),
  missing:
    courier.value && amountToFreeShipping(total.value) > 0
      ? lei(amountToFreeShipping(total.value))
      : undefined
}))
const courierPrice = computed(() =>
  courierShippingCost.value === 0 ? 'Gratuit' : lei(COURIER_SHIPPING_COST)
)
const COURIER_SHORT = `${COURIER_DELIVERY_DAYS} zile lucratoare de la confirmarea comenzii`
const PICKUP_SHORT = `gata in cel mult ${PICKUP_READY_DAYS} zile lucratoare`
// Pickup has no delivery address, so its parts are numbered 1 to 3.
const invoiceStep = computed(() => (courier.value ? 3 : 2))

// The summary's product list scrolls after about four products on a computer
// (36rem) and three on a phone (26rem). A white fade at its bottom shows there
// is more, gone once it reaches the end.
const summaryList = useTemplateRef<HTMLElement>('summaryList')
const listAtEnd = ref(true)
function checkListEnd() {
  const el = summaryList.value
  if (el) listAtEnd.value = el.scrollTop + el.clientHeight >= el.scrollHeight - 2
}
watch(
  () => cartItems.value.length,
  () => nextTick(checkListEnd)
)
onMounted(checkListEnd)

// ---- Placing the order

const isSubmitting = ref(false)
const termsAccepted = ref(false)
// What stopped the last click, under the button and in the phone's bar, until
// the next click.
const problem = ref<{ kind: 'email' | 'terms' | 'fields' | 'other'; text: string } | null>(null)
watch(termsAccepted, (accepted) => {
  if (accepted && problem.value?.kind === 'terms') problem.value = null
})

// The typed places' errors show once an order was tried, and follow the
// fields from then on.
const showFieldErrors = ref(false)
const needed = computed(() =>
  neededPlaces({
    shippingMethod: deliveryMethod.value,
    invoice: invoice.value,
    billingWhere: billingWhere.value
  })
)
const deliveryErrors = computed(() =>
  showFieldErrors.value && needed.value.delivery && deliveryChoice.value === 'new'
    ? fieldErrors(addressFormSchema, deliveryAddress.value)
    : {}
)
const billingErrors = computed(() =>
  showFieldErrors.value && needed.value.billing && billingChoice.value === 'new'
    ? fieldErrors(addressFormSchema, billingAddress.value)
    : {}
)
const companyErrors = computed(() =>
  showFieldErrors.value && needed.value.company && companyChoice.value === 'new'
    ? fieldErrors(billingAddressSchema, company.value)
    : {}
)
const hasFieldErrors = computed(
  () =>
    Object.keys(deliveryErrors.value).length +
      Object.keys(billingErrors.value).length +
      Object.keys(companyErrors.value).length >
    0
)
watch(hasFieldErrors, (has) => {
  if (!has && problem.value?.kind === 'fields') problem.value = null
})

// Saves a typed address or company and picks it, so a second click (after a
// changed price, say) uses it rather than saving it again. The saved one joins
// the list here, without loading the list again: a load that fails empties it,
// and the page then shows fields to edit while the order uses the saved place.
function savedId(created: { id: number } | undefined): number {
  if (!created) throw new Error('Nu am putut salva adresa. Incearca din nou.')
  return created.id
}
async function saveAddress(value: AddressValue): Promise<number> {
  const created = await $fetch('/api/user/addresses', {
    method: 'POST',
    body: { ...value, phone: value.phone.replace(/\s+/g, '') }
  })
  const id = savedId(created)
  if (created && !userAddresses.value?.some((a) => a.id === id)) {
    userAddresses.value = [...(userAddresses.value ?? []), created]
  }
  return id
}
async function saveTypedPlaces() {
  const need = needed.value
  if (need.delivery && deliveryChoice.value === 'new') {
    deliveryChoice.value = await saveAddress(deliveryAddress.value)
    // Unused invoice fields start from it, should the customer switch to
    // pickup after a failed order.
    if (!need.billing && billingChoice.value === 'new') billingChoice.value = deliveryChoice.value
  }
  if (need.billing && billingChoice.value === 'new') {
    billingChoice.value = await saveAddress(billingAddress.value)
  }
  if (need.company && companyChoice.value === 'new') {
    const created = await $fetch('/api/user/billing-addresses', {
      method: 'POST',
      body: billingAddressSchema.parse(company.value)
    })
    const id = savedId(created)
    if (created && !userCompanies.value?.some((c) => c.id === id)) {
      userCompanies.value = [...(userCompanies.value ?? []), created]
    }
    companyChoice.value = id
  }
}

function scrollToFirstError() {
  nextTick(() => {
    const field = document.querySelector<HTMLElement>('[aria-invalid="true"]')
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    field?.focus({ preventScroll: true })
  })
}

async function submitOrder() {
  if (isSubmitting.value) return
  problem.value = null
  if (!isEmailVerified.value) {
    problem.value = { kind: 'email', text: 'Confirma intai adresa de email (linkul din email).' }
    return
  }
  if (cartItems.value.length === 0) {
    problem.value = { kind: 'other', text: 'Cosul este gol.' }
    return
  }
  showFieldErrors.value = true
  if (hasFieldErrors.value) {
    problem.value = { kind: 'fields', text: 'Completeaza campurile marcate cu rosu.' }
    scrollToFirstError()
    return
  }
  if (!termsAccepted.value) {
    problem.value = { kind: 'terms', text: 'Bifeaza acordul ca sa poti plasa comanda.' }
    document.getElementById('plaseaza')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return
  }

  // Block a second submit from here on, including while the cart refreshes
  // below, and lock the cart everywhere on the page (these lines, the header's
  // cart, favorites) until the order is placed.
  isSubmitting.value = true
  cartLocked.value = true
  try {
    // The prices the customer is looking at, taken first: a cart read that
    // answers during the waits below can bring newer prices, and the server
    // must still refuse the order (409) if a price changed meanwhile.
    // With them, the products and quantities on screen: the order must be this
    // cart, which the server checks too.
    const priceSnapshots = cartItems.value.map((item) => ({
      productId: item.productId,
      price: item.product?.price ?? 0,
      quantity: item.quantity
    }))

    // The server orders the cart it holds, so save any edit still waiting,
    // before syncCart(): it saves them too but ignores a failure. The cart is
    // locked, so nothing changes after this. If a quantity change failed, the
    // line is back at the server's quantity, and if a removal failed, the line
    // is still there, each with a toast: stop, so the customer sees what would
    // be ordered.
    if (!(await saveCartEdits())) {
      problem.value = {
        kind: 'other',
        text: 'Cosul nu a putut fi salvat. Verifica produsele, apoi plaseaza comanda din nou.'
      }
      return
    }

    // Merge any guest products first, so the cart the server orders is the cart
    // shown here. This also waits for a product still being added.
    await syncCart()

    // The cart read back from the server can differ from the one on screen:
    // a product added just before the order, a quantity change that failed on
    // screen but was saved, or a change from another tab. The page now shows
    // the server's cart; stop so the customer checks it, and the next click
    // orders what is shown.
    if (!sameCartQuantities(priceSnapshots, cartItems.value)) {
      problem.value = {
        kind: 'other',
        text: 'Cosul s-a actualizat. Verifica produsele si cantitatile, apoi plaseaza comanda din nou.'
      }
      return
    }

    if (cartItems.value.length === 0) {
      problem.value = { kind: 'other', text: 'Cosul este gol.' }
      return
    }

    // The typed address or company goes to the account first: the order
    // takes saved ids only.
    try {
      await saveTypedPlaces()
    } catch (e) {
      problem.value = {
        kind: 'other',
        text: fetchFailure(e).message || 'Nu am putut salva adresa. Incearca din nou.'
      }
      return
    }

    const ids = checkoutOrderIds({
      shippingMethod: deliveryMethod.value,
      invoice: invoice.value,
      billingWhere: billingWhere.value,
      deliveryId: deliveryChoice.value === 'new' ? null : deliveryChoice.value,
      billingId: billingChoice.value === 'new' ? null : billingChoice.value,
      companyId: companyChoice.value === 'new' ? null : companyChoice.value
    })
    const payload = {
      shippingMethod: deliveryMethod.value,
      paymentMethod,
      ...ids,
      termsAccepted: true as const,
      // This click's id for its order. The request sent again below carries it
      // and gets the order the first one saved, never a second order. The next
      // click gets a new one, so it can't be answered with an older order.
      clientToken: newClientToken(),
      priceSnapshots
    }

    // changeCart reads the cart again afterwards, whether this works or not:
    // empty after an order, and after a failure (e.g. a product just became
    // unavailable) the page never keeps showing a cart that can't be ordered.
    // whenCartIsIdle waits for that read.
    // A dropped connection (which ofetch counts as a 500) or a server error is
    // sent again, up to twice: if the order was saved and only its answer was
    // lost, the server answers with that order (clientToken).
    const res = await changeCart(() =>
      $fetch('/api/orders', {
        method: 'POST',
        body: payload,
        retry: 2,
        retryDelay: 1000,
        retryStatusCodes: [500, 502, 503, 504]
      })
    )
    await whenCartIsIdle()

    navigateTo(
      {
        name: 'order-placed',
        query: {
          order: res.orderNumber,
          payment: paymentMethod,
          shipping: deliveryMethod.value
        }
      },
      { replace: true }
    )
  } catch (e) {
    const failure = fetchFailure(e)
    // Price-change retry path: wait until the summary has the new prices, so
    // the customer can re-confirm.
    if (failure.status === 409 && failure.data.priceChanged) {
      await whenCartIsIdle()
      problem.value = {
        kind: 'other',
        text: 'Preturile s-au actualizat. Verifica totalul, apoi plaseaza comanda din nou.'
      }
      return
    }
    // The server's cart differs from the one shown (see the check before the
    // order): wait until it is shown, and the next click orders that.
    if (failure.status === 409 && failure.data.cartChanged) {
      await whenCartIsIdle()
      problem.value = {
        kind: 'other',
        text: 'Cosul s-a actualizat. Verifica produsele si cantitatile, apoi plaseaza comanda din nou.'
      }
      return
    }
    problem.value = {
      kind: 'other',
      text: failure.message || 'Comanda nu a putut fi plasata. Incearca din nou.'
    }
    // The order button unlocks only once the server's cart is shown.
    await whenCartIsIdle()
  } finally {
    isSubmitting.value = false
    cartLocked.value = false
  }
}
</script>

<template>
  <UContainer class="max-w-6xl pt-8 pb-36 lg:pb-12">
    <h1 class="text-4xl font-bold text-highlighted">Finalizare comanda</h1>

    <div
      v-if="!isEmailVerified"
      class="mt-6 flex flex-col gap-3 rounded-sm border border-default bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex gap-3 text-sm">
        <UIcon
          name="i-lucide-mail-warning"
          class="mt-0.5 size-5 shrink-0 text-highlighted"
          aria-hidden="true"
        />
        <div>
          <p class="font-semibold text-highlighted">Confirma adresa de email</p>
          <p class="text-default">
            Ca sa poti plasa comanda, deschide linkul pe care ti l-am trimis pe email.
          </p>
        </div>
      </div>
      <UButton
        color="neutral"
        variant="outline"
        class="h-11 shrink-0 justify-center"
        :loading="isResendingVerification"
        :disabled="resendCooldown > 0"
        @click="resendVerificationEmail"
        >{{ resendCooldown > 0 ? 'Trimis' : 'Retrimite emailul' }}</UButton
      >
    </div>

    <div class="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div class="space-y-8">
        <CheckoutSection title="Livrare" :step="1">
          <CheckoutChoices legend="Livrare" side-by-side="sm">
            <CheckoutChoice
              v-model="deliveryMethod"
              name="livrare"
              value="courier"
              title="Livrare prin curier"
              :price="courierPrice"
              :note="COURIER_SHORT"
            />
            <CheckoutChoice
              v-model="deliveryMethod"
              name="livrare"
              value="pickup"
              title="Ridicare personala"
              price="Gratuit"
            >
              <template #note>
                <!-- A new tab, so nothing typed here is lost. -->
                <NuxtLink
                  :to="{ name: 'about', hash: '#locatie' }"
                  target="_blank"
                  class="text-primary underline underline-offset-2 hover:decoration-2"
                  >Sector 6</NuxtLink
                >
                <span> · {{ PICKUP_SHORT }}</span>
              </template>
            </CheckoutChoice>
          </CheckoutChoices>
        </CheckoutSection>

        <CheckoutSection v-if="courier" title="Adresa de livrare" :step="2">
          <CheckoutAddressFields
            id="livrare"
            v-model="deliveryAddress"
            v-model:choice="deliveryChoice"
            change-label="Schimba adresa de livrare"
            :counties="countyNames"
            :saved="userAddresses ?? []"
            :errors="deliveryErrors"
            @pick="openPicker('delivery')"
          />
        </CheckoutSection>

        <CheckoutSection title="Factura" :step="invoiceStep">
          <CheckoutChoices legend="Factura" side-by-side="always">
            <CheckoutChoice
              v-model="invoice"
              name="factura"
              value="person"
              title="Persoana fizica"
            />
            <CheckoutChoice v-model="invoice" name="factura" value="company" title="Firma" />
          </CheckoutChoices>
          <CheckoutCompanyFields
            v-if="invoice === 'company'"
            v-model="company"
            v-model:choice="companyChoice"
            :counties="countyNames"
            class="mt-5"
            :saved="userCompanies ?? []"
            :errors="companyErrors"
            @pick="openPicker('company')"
          />
          <template v-else-if="courier">
            <CheckoutChoices legend="Adresa de facturare" show-legend class="mt-5">
              <CheckoutChoice
                v-model="billingWhere"
                name="adresa-factura"
                value="same"
                title="Aceeasi cu adresa de livrare"
              />
              <CheckoutChoice
                v-model="billingWhere"
                name="adresa-factura"
                value="other"
                title="Alta persoana sau adresa"
              />
            </CheckoutChoices>
            <CheckoutAddressFields
              v-if="billingWhere === 'other'"
              id="factura"
              v-model="billingAddress"
              v-model:choice="billingChoice"
              change-label="Schimba adresa de facturare"
              :counties="countyNames"
              class="mt-5"
              :saved="userAddresses ?? []"
              :errors="billingErrors"
              @pick="openPicker('billing')"
            />
          </template>
          <template v-else>
            <p class="mt-5 mb-3 text-sm font-semibold text-highlighted">
              Numele si adresa de facturare
            </p>
            <CheckoutAddressFields
              id="factura"
              v-model="billingAddress"
              v-model:choice="billingChoice"
              change-label="Schimba adresa de facturare"
              :counties="countyNames"
              :saved="userAddresses ?? []"
              :errors="billingErrors"
              @pick="openPicker('billing')"
            />
          </template>
        </CheckoutSection>

        <CheckoutSection title="Plata" :step="invoiceStep + 1">
          <p class="rounded-sm border border-default bg-white p-4 text-sm text-default">
            <strong class="font-semibold text-highlighted">Transfer bancar. </strong>
            Dupa plasarea comenzii iti vom trimite pe email factura proforma cu toate detaliile de
            plata.
          </p>
        </CheckoutSection>
      </div>

      <aside
        aria-labelledby="sumar"
        class="h-fit rounded-sm border border-default bg-white p-5 lg:sticky lg:top-32"
      >
        <h2 id="sumar" class="text-lg font-semibold text-highlighted">
          Sumar comanda
          <span v-if="cartItems.length" class="text-base font-normal text-muted"
            >({{ formatProductCount(cartItems.length) }})</span
          >
        </h2>
        <p v-if="!cartItems.length" class="mt-4 text-default">
          Cosul tau este gol.
          <NuxtLink :to="{ name: 'index' }" class="text-primary underline underline-offset-2"
            >Inapoi la magazin</NuxtLink
          >
        </p>
        <div v-else class="relative mt-2">
          <div
            ref="summaryList"
            class="-mr-3 max-h-[26rem] overflow-y-auto pr-3 lg:max-h-[36rem] lg:overscroll-contain"
            @scroll="checkListEnd"
          >
            <ul class="[&>li:last-child]:border-b-0">
              <CartPanelLine
                v-for="item in cartItems"
                :key="item.id || item.productId"
                :item="item"
              />
            </ul>
          </div>
          <div
            class="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-white to-transparent transition-opacity duration-200"
            :class="listAtEnd ? 'opacity-0' : 'opacity-100'"
            aria-hidden="true"
          />
        </div>
        <div v-if="cartItems.length" class="mt-2 border-t border-default pt-4">
          <CheckoutTotals v-bind="totals" />
        </div>
        <div id="plaseaza" class="mt-5">
          <!-- The terms error is the message under the button: the checkbox points
               to it, so moving to the checkbox says what's wrong. -->
          <UCheckbox
            v-model="termsAccepted"
            :color="problem?.kind === 'terms' ? 'error' : 'primary'"
            :aria-invalid="problem?.kind === 'terms' || undefined"
            :aria-describedby="problem?.kind === 'terms' ? 'problema-comanda' : undefined"
          >
            <template #label>
              <span class="text-sm font-normal text-default">
                Sunt de acord cu
                <NuxtLink
                  :to="{ name: 'terms-and-conditions' }"
                  target="_blank"
                  class="text-primary underline underline-offset-2"
                  >termenii si conditiile</NuxtLink
                >
                si
                <NuxtLink
                  :to="{ name: 'privacy-policy' }"
                  target="_blank"
                  class="text-primary underline underline-offset-2"
                  >politica de confidentialitate</NuxtLink
                >.
              </span>
            </template>
          </UCheckbox>
          <UButton
            size="xl"
            block
            class="mt-4 h-12 justify-center"
            :loading="isSubmitting"
            @click="submitOrder"
            >Plaseaza comanda</UButton
          >
          <div v-if="problem" class="mt-2 text-sm" role="alert">
            <p id="problema-comanda" class="font-semibold text-error">{{ problem.text }}</p>
            <template v-if="problem.kind === 'email'">
              <p v-if="resendCooldown > 0" class="mt-1 text-default">
                Ti-am trimis din nou linkul.
              </p>
              <UButton
                v-else
                color="neutral"
                variant="link"
                class="mt-1 p-0 text-highlighted underline"
                :loading="isResendingVerification"
                @click="resendVerificationEmail"
                >Retrimite emailul</UButton
              >
            </template>
          </div>
          <p class="mt-3 text-center text-sm text-default">
            Ai intrebari? Suna la
            <a
              href="tel:+40751022882"
              class="font-semibold whitespace-nowrap text-highlighted underline"
              >0751 022 882</a
            >
          </p>
        </div>
      </aside>
    </div>

    <!-- Phone: the total and the button stay at the bottom, with what stopped
         the last click above them. -->
    <div
      class="fixed inset-x-0 bottom-0 z-30 border-t border-default bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div v-if="problem" class="mb-3 flex items-start gap-3 border-b border-default pb-3 text-sm">
        <UIcon
          name="i-lucide-circle-alert"
          class="mt-0.5 size-5 shrink-0 text-error"
          aria-hidden="true"
        />
        <p class="min-w-0 flex-1 font-semibold text-error">{{ problem.text }}</p>
        <template v-if="problem.kind === 'email'">
          <span v-if="resendCooldown > 0" class="shrink-0 self-center text-sm text-default"
            >Trimis</span
          >
          <UButton
            v-else
            color="neutral"
            variant="outline"
            class="h-11 shrink-0 self-center"
            :loading="isResendingVerification"
            @click="resendVerificationEmail"
            >Retrimite</UButton
          >
        </template>
      </div>
      <div class="flex items-center justify-between gap-3">
        <div>
          <p class="text-xs text-muted">Total</p>
          <p class="text-lg font-bold text-highlighted tabular-nums">{{ totals.total }}</p>
        </div>
        <UButton size="lg" class="h-11" :loading="isSubmitting" @click="submitOrder"
          >Plaseaza comanda</UButton
        >
      </div>
    </div>

    <CheckoutPicker
      v-model:open="pickerOpen"
      v-bind="pickerProps"
      @use="usePlace"
      @add="addPlace"
    />
  </UContainer>
</template>
