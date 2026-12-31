<script setup lang="ts">
import type { z } from 'zod'
import { forgotPasswordFormSchema } from '~~/shared/schemas/auth'
import type { FormSubmitEvent } from '@nuxt/ui'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

// Open to signed-in users too: someone signed in may still need a reset link.
const toast = useToast()
const submitted = ref(false)
const isSubmitting = ref(false)
const turnstileToken = ref('')
const turnstile = useTemplateRef('turnstile')

const state = reactive({
  email: ''
})

type Schema = z.output<typeof forgotPasswordFormSchema>

async function onSubmit(payload: FormSubmitEvent<Schema>) {
  isSubmitting.value = true
  try {
    await $fetch('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: payload.data.email, turnstileToken: turnstileToken.value }
    })
    submitted.value = true
  } catch (err) {
    turnstileToken.value = ''
    turnstile.value?.reset()
    toast.add({
      title: 'Eroare',
      description: fetchFailure(err).message || 'A aparut o eroare. Incearca din nou.',
      color: 'error'
    })
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <UContainer class="flex max-w-md flex-col py-10 lg:py-16">
    <template v-if="submitted">
      <div class="flex flex-col items-start gap-4 border-t border-default pt-6">
        <UIcon name="i-lucide-mail-check" class="size-10 text-primary" aria-hidden="true" />
        <h1 class="text-3xl font-bold text-highlighted">Verifica-ti emailul</h1>
        <p class="text-sm text-default">
          Daca adresa introdusa exista in sistemul nostru, vei primi in cateva minute un email cu
          instructiuni de resetare a parolei.
        </p>
        <UButton
          :to="{ name: 'user-login' }"
          color="neutral"
          variant="outline"
          class="mt-2 min-h-11 bg-white"
        >
          Inapoi la autentificare
        </UButton>
      </div>
    </template>

    <template v-else>
      <div class="mb-6">
        <h1 class="text-3xl font-bold text-highlighted">Resetare parola</h1>
        <p class="mt-1 text-sm text-muted">
          Introdu adresa de email si iti trimitem un link pentru a-ti reseta parola.
        </p>
      </div>

      <UForm
        :schema="forgotPasswordFormSchema"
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
          Trimite linkul
        </UButton>
      </UForm>

      <p class="mt-6 text-center text-sm">
        <ULink :to="{ name: 'user-login' }" class="font-semibold text-primary hover:underline">
          Inapoi la autentificare
        </ULink>
      </p>
    </template>
  </UContainer>
</template>
