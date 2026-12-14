<script setup lang="ts">
import type { z } from 'zod'
import { resetPasswordFormSchema } from '~~/shared/schemas/auth'
import type { FormSubmitEvent } from '@nuxt/ui'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

// Open to signed-in users too. The link can be opened by someone who is
// signed in, such as a Google-only account that asked for a password from /cont.
const route = useRoute()
const toast = useToast()
const { loggedIn, fetch: refreshSession } = useUserSession()

const token = computed(() => {
  const q = route.query.token
  return Array.isArray(q) ? q[0] : (q ?? undefined)
})

if (!token.value) {
  await navigateTo({ name: 'user-forgot-password' })
}

const state = reactive({
  password: '',
  confirmPassword: ''
})

type Schema = z.output<typeof resetPasswordFormSchema>

const tokenInvalid = ref(false)
const isSubmitting = ref(false)

async function onSubmit(payload: FormSubmitEvent<Schema>) {
  isSubmitting.value = true
  try {
    await $fetch('/api/auth/reset-password', {
      method: 'POST',
      body: { token: token.value, password: payload.data.password }
    })
    // The new password signs out the account's other sessions. A session for
    // this same account on this device stays signed in, so check the session
    // again to know where to go.
    await refreshSession()
    if (loggedIn.value) {
      toast.add({ title: 'Parola a fost salvata', color: 'success' })
      await navigateTo({ name: 'user' })
    } else {
      toast.add({
        title: 'Parola resetata',
        description: 'Te poti autentifica cu noua parola.',
        color: 'success'
      })
      await navigateTo({ name: 'user-login' })
    }
  } catch (err) {
    if (fetchFailure(err).status === 400) {
      tokenInvalid.value = true
    } else {
      toast.add({
        title: 'Eroare',
        description: 'A aparut o eroare. Incearca din nou.',
        color: 'error'
      })
    }
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <UContainer class="flex max-w-md flex-col py-10 lg:py-16">
    <template v-if="tokenInvalid">
      <div class="flex flex-col items-start gap-4 border-t border-default pt-6">
        <UIcon name="i-lucide-link-2-off" class="size-10 text-error" aria-hidden="true" />
        <h1 class="text-3xl font-bold text-highlighted">Link invalid sau expirat</h1>
        <p class="text-sm text-default">
          Acest link de resetare nu mai este valabil. Linkurile expira dupa 1 ora si pot fi folosite
          o singura data.
        </p>
        <UButton :to="{ name: 'user-forgot-password' }" class="mt-2 min-h-11">
          Solicita un nou link
        </UButton>
      </div>
    </template>

    <template v-else>
      <div class="mb-6">
        <h1 class="text-3xl font-bold text-highlighted">Parola noua</h1>
        <p class="mt-1 text-sm text-muted">Introdu noua parola pentru contul tau.</p>
      </div>

      <UForm
        :schema="resetPasswordFormSchema"
        :state="state"
        class="space-y-4 border-t border-default pt-6"
        @submit="onSubmit"
      >
        <UFormField
          label="Parola noua"
          name="password"
          description="Minim 8 caractere, o litera mare si o cifra."
          required
        >
          <PasswordInput
            v-model="state.password"
            autocomplete="new-password"
            placeholder="Alege o parola noua"
          />
        </UFormField>

        <UFormField label="Confirma parola" name="confirmPassword" required>
          <PasswordInput
            v-model="state.confirmPassword"
            autocomplete="new-password"
            placeholder="Repeta parola noua"
          />
        </UFormField>

        <UButton
          type="submit"
          size="lg"
          block
          :loading="isSubmitting"
          class="min-h-11 justify-center"
        >
          Seteaza parola noua
        </UButton>
      </UForm>
    </template>
  </UContainer>
</template>
