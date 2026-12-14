<script setup lang="ts">
import type { z } from 'zod'
import { loginFormSchema } from '~~/shared/schemas/auth'
import type { FormSubmitEvent } from '@nuxt/ui'
import { safeRedirectPath } from '~~/shared/utils/redirect'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

definePageMeta({
  middleware: 'guest'
})

const { fetch } = useUserSession()
const toast = useToast()
const route = useRoute()
const router = useRouter()
const turnstileToken = ref('')
const turnstile = useTemplateRef('turnstile')
const isSubmitting = ref(false)

// The page that sent the visitor here (?redirect=, set by the route
// middleware), e.g. /comanda. Every way of signing in returns to it.
const redirectTo = safeRedirectPath(route.query.redirect)
const redirectQuery = redirectTo ? { redirect: redirectTo } : {}
const googleAuthUrl = redirectTo
  ? `/auth/google?redirect=${encodeURIComponent(redirectTo)}`
  : '/auth/google'

// A failed Google sign-in redirects here with ?error=oauth_failed, or with
// ?error=oauth_unverified when Google itself reports that it hasn't confirmed
// the address of the Google account (email_verified: false). That is Google's
// own check, not the confirmation link this shop emails. Gmail addresses are
// always confirmed; it happens with a Google account made for another address.
const GOOGLE_ERRORS: Record<string, string> = {
  oauth_failed: 'Autentificarea cu Google nu a reusit. Incearca din nou.',
  oauth_unverified:
    'Google nu a confirmat adresa de email a contului tau. Intra cu email si parola sau creeaza un cont.'
}

onMounted(() => {
  const description = GOOGLE_ERRORS[String(route.query.error)]
  if (!description) return
  toast.add({
    title: 'Autentificare esuata',
    description,
    color: 'error',
    // The default 2.5 s is too short to read this, and it can't be shown again:
    // it comes from a redirect.
    duration: 8000
  })
  const { error: _, ...query } = route.query
  router.replace({ query })
})

const state = reactive({
  email: '',
  password: '',
  remember: false
})

type Schema = z.output<typeof loginFormSchema>

async function onSubmit(payload: FormSubmitEvent<Schema>) {
  isSubmitting.value = true
  try {
    await $fetch('/api/login', {
      method: 'POST',
      body: { ...payload.data, turnstileToken: turnstileToken.value }
    })
    await fetch()
    toast.add({ title: 'Autentificare reusita', color: 'success' })
    await navigateTo(redirectTo ?? { name: 'index' })
  } catch (err) {
    turnstileToken.value = ''
    turnstile.value?.reset()
    toast.add({
      title: 'Autentificare esuata',
      description: fetchFailure(err).message || 'Datele introduse nu sunt valide',
      color: 'error'
    })
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <UContainer class="flex max-w-md flex-col py-10 lg:py-16">
    <div class="mb-6">
      <h1 class="text-3xl font-bold text-highlighted">Intra in cont</h1>
      <p class="mt-1 text-sm text-muted">
        <span>Nu ai cont? </span>
        <ULink
          :to="{ name: 'user-register', query: redirectQuery }"
          class="font-semibold text-primary hover:underline"
        >
          Creeaza un cont
        </ULink>
      </p>
    </div>

    <UForm
      :schema="loginFormSchema"
      :state="state"
      class="space-y-4 border-t border-default pt-6"
      @submit="onSubmit"
    >
      <UFormField label="Email" name="email" required>
        <UInput
          v-model="state.email"
          type="email"
          autocomplete="email"
          placeholder="nume@exemplu.ro"
          class="w-full"
        />
      </UFormField>

      <UFormField label="Parola" name="password" required>
        <template #hint>
          <ULink
            :to="{ name: 'user-forgot-password' }"
            class="text-xs font-semibold text-primary hover:underline"
          >
            Ai uitat parola?
          </ULink>
        </template>
        <PasswordInput
          v-model="state.password"
          autocomplete="current-password"
          placeholder="Parola ta"
        />
      </UFormField>

      <UCheckbox v-model="state.remember" name="remember" label="Tine-ma autentificat" />

      <div class="flex justify-center pt-1">
        <NuxtTurnstile ref="turnstile" v-model="turnstileToken" />
      </div>

      <UButton
        type="submit"
        size="lg"
        block
        :loading="isSubmitting"
        class="min-h-11 justify-center"
      >
        Autentificare
      </UButton>
    </UForm>

    <div class="my-6 flex items-center gap-3 text-xs text-muted">
      <span class="h-px flex-1 bg-border" aria-hidden="true" />
      <span>sau</span>
      <span class="h-px flex-1 bg-border" aria-hidden="true" />
    </div>

    <UButton
      :to="googleAuthUrl"
      external
      color="neutral"
      variant="outline"
      icon="i-simple-icons-google"
      size="lg"
      block
      class="min-h-11 justify-center bg-white"
    >
      Continua cu Google
    </UButton>
  </UContainer>
</template>
