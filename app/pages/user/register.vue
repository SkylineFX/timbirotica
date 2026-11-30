<script setup lang="ts">
import type { z } from 'zod'
import { registerFormSchema } from '~~/shared/schemas/auth'
import type { FormSubmitEvent, AuthFormField } from '@nuxt/ui'
import { safeRedirectPath } from '~~/shared/utils/redirect'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

definePageMeta({
  middleware: 'guest'
})

const toast = useToast()
const route = useRoute()
const turnstileToken = ref('')
const turnstile = useTemplateRef('turnstile')

// The page that sent the visitor to sign in (?redirect=), e.g. /checkout.
// After registering they go back there. The checkout asks them to confirm
// their email before the order can be placed.
const redirectTo = safeRedirectPath(route.query.redirect)
const redirectQuery = redirectTo ? { redirect: redirectTo } : {}

const fields: AuthFormField[] = [
  {
    name: 'firstName',
    type: 'text',
    label: 'Prenume',
    placeholder: 'Introduceti prenumele',
    required: true
  },
  {
    name: 'lastName',
    type: 'text',
    label: 'Nume',
    placeholder: 'Introduceti numele',
    required: true
  },
  {
    name: 'phone',
    type: 'text',
    label: 'Numar de telefon',
    placeholder: '07xxxxxxxx',
    required: true
  },
  {
    name: 'email',
    type: 'email',
    label: 'Email',
    placeholder: 'Introduceti adresa de email',
    required: true
  },
  {
    name: 'password',
    label: 'Parola',
    type: 'password',
    required: true
  },
  {
    name: 'passwordConfirm',
    label: 'Confirmare parola',
    type: 'password',
    required: true
  }
]

const providers = [
  {
    label: 'Google',
    icon: 'i-simple-icons-google',
    to: redirectTo ? `/auth/google?redirect=${encodeURIComponent(redirectTo)}` : '/auth/google',
    exact: true,
    external: true
  }
]

type Schema = z.output<typeof registerFormSchema>

async function onSubmit(payload: FormSubmitEvent<Schema>) {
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
    await navigateTo(redirectTo ?? '/')
  } catch (err) {
    turnstileToken.value = ''
    turnstile.value?.reset()
    toast.add({
      title: 'Inregistrare esuata',
      description: fetchFailure(err).message || 'Eroare la inregistrare.',
      color: 'error'
    })
  }
}
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-4 p-4">
    <UPageCard class="w-full max-w-md">
      <UAuthForm
        :schema="registerFormSchema"
        title="Inregistrare"
        description="Introduceti datele dumneavoastra pentru a va putea crea contul."
        icon="i-lucide-user"
        :fields="fields"
        :providers="providers"
        separator="sau"
        :submit="{ label: 'Creeaza cont' }"
        :ui="{
          form: 'grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5 space-y-0 sm:[&>*]:col-span-2 sm:[&>*:nth-child(1)]:col-span-1 sm:[&>*:nth-child(2)]:col-span-1'
        }"
        @submit="onSubmit"
      >
        <template #description>
          Ai deja un cont?
          <ULink
            :to="{ path: '/user/login', query: redirectQuery }"
            class="font-medium text-primary"
            >Autentificare</ULink
          >.
        </template>

        <template #password-field="{ state }">
          <PasswordInput v-model="state.password" placeholder="Introduceti parola" />
        </template>

        <template #passwordConfirm-field="{ state }">
          <PasswordInput v-model="state.passwordConfirm" placeholder="Confirmati parola" />
        </template>
      </UAuthForm>
    </UPageCard>
    <div class="mt-2 flex justify-center">
      <NuxtTurnstile ref="turnstile" v-model="turnstileToken" />
    </div>
  </div>
</template>
