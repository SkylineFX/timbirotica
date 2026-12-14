<script setup lang="ts">
import type { z } from 'zod'
import { registerFormSchema } from '~~/shared/schemas/auth'
import type { FormSubmitEvent } from '@nuxt/ui'
import { safeRedirectPath } from '~~/shared/utils/redirect'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

definePageMeta({
  middleware: 'guest'
})

const toast = useToast()
const route = useRoute()
const turnstileToken = ref('')
const turnstile = useTemplateRef('turnstile')
const isSubmitting = ref(false)

// The page that sent the visitor to sign in (?redirect=), e.g. /comanda.
// After registering they go back there. The checkout asks them to confirm
// their email before the order can be placed.
const redirectTo = safeRedirectPath(route.query.redirect)
const redirectQuery = redirectTo ? { redirect: redirectTo } : {}
const googleAuthUrl = redirectTo
  ? `/auth/google?redirect=${encodeURIComponent(redirectTo)}`
  : '/auth/google'

const state = reactive({
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  password: '',
  passwordConfirm: ''
})

type Schema = z.output<typeof registerFormSchema>

async function onSubmit(payload: FormSubmitEvent<Schema>) {
  isSubmitting.value = true
  try {
    await $fetch('/api/register', {
      method: 'POST',
      body: {
        firstName: payload.data.firstName,
        lastName: payload.data.lastName,
        phone: payload.data.phone.replace(/\s+/g, ''),
        email: payload.data.email,
        password: payload.data.password,
        turnstileToken: turnstileToken.value
      }
    })
    toast.add({
      title: 'Inregistrare reusita',
      color: 'success'
    })
    const { fetch } = useUserSession()
    await fetch()
    await navigateTo(redirectTo ?? { name: 'index' })
  } catch (err) {
    turnstileToken.value = ''
    turnstile.value?.reset()
    toast.add({
      title: 'Inregistrare esuata',
      description: fetchFailure(err).message || 'Eroare la inregistrare.',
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
      <h1 class="text-3xl font-bold text-highlighted">Creeaza un cont</h1>
      <p class="mt-1 text-sm text-muted">
        <span>Ai deja un cont? </span>
        <ULink
          :to="{ name: 'user-login', query: redirectQuery }"
          class="font-semibold text-primary hover:underline"
        >
          Autentificare
        </ULink>
      </p>
    </div>

    <UForm
      :schema="registerFormSchema"
      :state="state"
      class="space-y-4 border-t border-default pt-6"
      @submit="onSubmit"
    >
      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField label="Prenume" name="firstName" required>
          <UInput
            v-model="state.firstName"
            autocomplete="given-name"
            placeholder="Prenumele tau"
            class="w-full"
          />
        </UFormField>

        <UFormField label="Nume" name="lastName" required>
          <UInput
            v-model="state.lastName"
            autocomplete="family-name"
            placeholder="Numele tau"
            class="w-full"
          />
        </UFormField>
      </div>

      <UFormField label="Numar de telefon" name="phone" required>
        <UInput
          v-model="state.phone"
          type="tel"
          autocomplete="tel"
          placeholder="07xxxxxxxx"
          class="w-full"
        />
      </UFormField>

      <UFormField label="Email" name="email" required>
        <UInput
          v-model="state.email"
          type="email"
          autocomplete="email"
          placeholder="nume@exemplu.ro"
          class="w-full"
        />
      </UFormField>

      <UFormField
        label="Parola"
        name="password"
        description="Minim 8 caractere, o litera mare si o cifra."
        required
      >
        <PasswordInput
          v-model="state.password"
          autocomplete="new-password"
          placeholder="Alege o parola"
        />
      </UFormField>

      <UFormField label="Confirmare parola" name="passwordConfirm" required>
        <PasswordInput
          v-model="state.passwordConfirm"
          autocomplete="new-password"
          placeholder="Repeta parola"
        />
      </UFormField>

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
        Creeaza cont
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
