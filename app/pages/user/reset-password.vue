<script setup lang="ts">
import type { z } from 'zod'
import { resetPasswordFormSchema } from '~~/shared/schemas/auth'
import type { FormSubmitEvent, AuthFormField } from '@nuxt/ui'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

// Open to signed-in users too. The link can be opened by someone who is
// signed in, such as a Google-only account that asked for a password from /user.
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

const fields: AuthFormField[] = [
  {
    name: 'password',
    type: 'password',
    label: 'Parola noua',
    required: true
  },
  {
    name: 'confirmPassword',
    type: 'password',
    label: 'Confirma parola',
    required: true
  }
]

type Schema = z.output<typeof resetPasswordFormSchema>

const tokenInvalid = ref(false)

async function onSubmit(payload: FormSubmitEvent<Schema>) {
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
        description: 'A aparut o eroare. Te rugam sa incerci din nou.',
        color: 'error'
      })
    }
  }
}
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-4 p-4">
    <UPageCard class="w-full max-w-md">
      <template v-if="tokenInvalid">
        <div class="flex flex-col items-center gap-4 px-2 py-6 text-center">
          <UIcon name="i-lucide-link-2-off" class="h-12 w-12 text-red-500" />
          <h2 class="text-xl font-bold text-gray-900">Link invalid sau expirat</h2>
          <p class="text-sm text-gray-500">
            Acest link de resetare nu mai este valabil. Linkurile expira dupa 1 ora si pot fi
            folosite o singura data.
          </p>
          <UButton
            :to="{ name: 'user-forgot-password' }"
            color="primary"
            variant="subtle"
            class="mt-2"
          >
            Solicita un nou link
          </UButton>
        </div>
      </template>

      <template v-else>
        <UAuthForm
          :schema="resetPasswordFormSchema"
          title="Parola noua"
          icon="i-lucide-lock-keyhole"
          :fields="fields"
          :submit="{ label: 'Seteaza parola noua' }"
          @submit="onSubmit"
        >
          <template #description> Introdu noua parola pentru contul tau. </template>

          <template #password-field="{ state }">
            <PasswordInput v-model="state.password" placeholder="Introduceti parola noua" />
          </template>

          <template #confirmPassword-field="{ state }">
            <PasswordInput v-model="state.confirmPassword" placeholder="Repetati parola noua" />
          </template>
        </UAuthForm>
      </template>
    </UPageCard>
  </div>
</template>
