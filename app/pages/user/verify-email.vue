<script setup lang="ts">
import { fetchFailure } from '~~/shared/utils/fetchFailure'

const route = useRoute()
const toast = useToast()
const { loggedIn } = useUserSession()
const { cartItems, isLoading: isCartLoading } = useCart()

const token = computed(() => {
  const q = route.query.token
  return Array.isArray(q) ? q[0] : (q ?? undefined)
})

const status = ref<'pending' | 'success' | 'already-verified' | 'invalid' | 'error'>('pending')
const redirectIn = ref(5)
let redirectTimer: ReturnType<typeof setInterval> | null = null

// Checkout only makes sense with products in the cart. Until the cart has
// loaded, the button and the countdown wait, but not the message above them.
const destinationKnown = computed(() => !loggedIn.value || !isCartLoading.value)
const goesToCheckout = computed(() => loggedIn.value && cartItems.value.length > 0)
const redirectTarget = computed(() => {
  if (!loggedIn.value) return { name: 'user-login' as const }
  return goesToCheckout.value ? { name: 'checkout' as const } : { name: 'index' as const }
})
const redirectDestination = computed(() =>
  goesToCheckout.value ? 'catre finalizarea comenzii' : 'catre pagina principala'
)

function startRedirect() {
  redirectIn.value = loggedIn.value ? 5 : 10
  redirectTimer = setInterval(() => {
    if (!destinationKnown.value) return
    redirectIn.value -= 1
    if (redirectIn.value <= 0) {
      if (redirectTimer) clearInterval(redirectTimer)
      navigateTo(redirectTarget.value)
    }
  }, 1000)
}

onMounted(async () => {
  if (!token.value) {
    status.value = 'invalid'
    return
  }
  try {
    await $fetch('/api/auth/verify-email', {
      method: 'POST',
      body: { token: token.value }
    })
    status.value = 'success'
    startRedirect()
  } catch (err) {
    if (fetchFailure(err).status === 400) {
      try {
        const result = await $fetch<{ verified: boolean }>('/api/auth/verification-status')
        if (result.verified) {
          status.value = 'already-verified'
          startRedirect()
          return
        }
      } catch {
        // not logged in or other error — fall through to invalid
      }
      status.value = 'invalid'
    } else {
      status.value = 'error'
    }
  }
})

const isResending = ref(false)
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

async function resendVerification() {
  isResending.value = true
  try {
    await $fetch('/api/auth/send-verification', { method: 'POST' })
    toast.add({
      title: 'Email trimis',
      description: 'Verifica casuta de email pentru noul link de confirmare.',
      color: 'success'
    })
    startCooldown(60)
  } catch (e) {
    const failure = fetchFailure(e)
    if (failure.status === 401) {
      toast.add({
        title: 'Autentificare necesara',
        description: 'Conecteaza-te in cont si reincearca.',
        color: 'error'
      })
      // Back here after signing in, where the button can send a new email. The
      // link in this page's address no longer works, or the button wouldn't show.
      navigateTo({ name: 'user-login', query: { redirect: route.fullPath } })
      return
    }
    const retryAfter = failure.data.retryAfter
    if (failure.status === 429 && typeof retryAfter === 'number' && retryAfter) {
      startCooldown(retryAfter)
      return
    }
    toast.add({
      title: 'Eroare',
      description: failure.message || 'Nu am putut trimite emailul. Incearca din nou.',
      color: 'error'
    })
  } finally {
    isResending.value = false
  }
}

onUnmounted(() => {
  if (redirectTimer) clearInterval(redirectTimer)
  if (cooldownTimer) clearInterval(cooldownTimer)
})
</script>

<template>
  <UContainer class="flex max-w-md flex-col py-12 lg:py-20">
    <div v-if="status === 'pending'" class="flex flex-col items-start gap-4">
      <UIcon
        name="i-lucide-loader-2"
        class="size-10 animate-spin text-primary"
        aria-hidden="true"
      />
      <h1 class="text-2xl font-bold text-highlighted">Confirmam adresa de email...</h1>
    </div>

    <div v-else-if="status === 'success'" class="flex flex-col items-start gap-4">
      <UIcon name="i-lucide-mail-check" class="size-10 text-primary" aria-hidden="true" />
      <h1 class="text-2xl font-bold text-highlighted">Adresa de email confirmata</h1>
      <p v-if="!destinationKnown" class="text-sm text-default">
        Iti multumim. Se incarca cosul tau...
      </p>
      <p v-else-if="loggedIn" class="text-sm text-default">
        Iti multumim. Vei fi redirectionat {{ redirectDestination }} in {{ redirectIn }}
        {{ redirectIn === 1 ? 'secunda' : 'secunde' }}.
      </p>
      <p v-else class="text-sm text-default">
        Iti multumim. Poti inchide aceasta fereastra, sau poti continua aici dupa autentificare. Vei
        fi redirectionat in {{ redirectIn }} {{ redirectIn === 1 ? 'secunda' : 'secunde' }}.
      </p>
      <UButton :to="redirectTarget" :loading="!destinationKnown" class="mt-2 min-h-11">
        {{ loggedIn ? 'Continua acum' : 'Autentifica-te' }}
      </UButton>
    </div>

    <div v-else-if="status === 'already-verified'" class="flex flex-col items-start gap-4">
      <UIcon name="i-lucide-mail-check" class="size-10 text-primary" aria-hidden="true" />
      <h1 class="text-2xl font-bold text-highlighted">Contul este deja confirmat</h1>
      <p v-if="!destinationKnown" class="text-sm text-default">
        Adresa de email a fost deja confirmata. Se incarca cosul tau...
      </p>
      <p v-else-if="loggedIn" class="text-sm text-default">
        Adresa de email a fost deja confirmata. Vei fi redirectionat {{ redirectDestination }} in
        {{ redirectIn }} {{ redirectIn === 1 ? 'secunda' : 'secunde' }}.
      </p>
      <p v-else class="text-sm text-default">
        Adresa de email a fost deja confirmata. Poti inchide aceasta fereastra, sau poti continua
        aici dupa autentificare. Vei fi redirectionat in {{ redirectIn }}
        {{ redirectIn === 1 ? 'secunda' : 'secunde' }}.
      </p>
      <UButton :to="redirectTarget" :loading="!destinationKnown" class="mt-2 min-h-11">
        {{ loggedIn ? 'Continua acum' : 'Autentifica-te' }}
      </UButton>
    </div>

    <div v-else-if="status === 'invalid'" class="flex flex-col items-start gap-4">
      <UIcon name="i-lucide-link-2-off" class="size-10 text-error" aria-hidden="true" />
      <h1 class="text-2xl font-bold text-highlighted">Link invalid sau expirat</h1>
      <p class="text-sm text-default">
        Acest link de confirmare nu mai este valabil. Apasa butonul de mai jos pentru a primi un
        email nou.
      </p>
      <UButton
        :loading="isResending"
        :disabled="resendCooldown > 0"
        class="mt-2 min-h-11"
        @click="resendVerification"
      >
        {{ resendCooldown > 0 ? `Trimite din nou (${resendCooldown}s)` : 'Trimite un email nou' }}
      </UButton>
    </div>

    <div v-else class="flex flex-col items-start gap-4">
      <UIcon name="i-lucide-circle-alert" class="size-10 text-error" aria-hidden="true" />
      <h1 class="text-2xl font-bold text-highlighted">A aparut o eroare</h1>
      <p class="text-sm text-default">Incearca din nou in cateva minute.</p>
    </div>
  </UContainer>
</template>
