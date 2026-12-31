<script setup lang="ts">
import { ref, computed } from 'vue'
import { vMaska } from 'maska/vue'
import { newPasswordSchema, profileSchema } from '~~/shared/schemas/auth'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

definePageMeta({
  layout: 'account',
  middleware: ['authenticated']
})

const { fetch: refreshSession } = useUserSession()
const toast = useToast()

const { data: userProfile, refresh: refreshProfile } = await useFetch('/api/user')
const isLoading = ref(false)

const form = ref({
  firstName: userProfile.value?.firstName || '',
  lastName: userProfile.value?.lastName || '',
  phone: userProfile.value?.phone || ''
})

watchEffect(() => {
  if (userProfile.value) {
    form.value.firstName = userProfile.value.firstName
    form.value.lastName = userProfile.value.lastName
    form.value.phone = userProfile.value.phone || ''
  }
})

const isDirty = computed(
  () =>
    form.value.firstName !== (userProfile.value?.firstName ?? '') ||
    form.value.lastName !== (userProfile.value?.lastName ?? '') ||
    form.value.phone.replace(/\s+/g, '') !== (userProfile.value?.phone ?? '')
)

async function saveProfile() {
  if (!isDirty.value) return
  const profile = profileSchema.safeParse({
    ...form.value,
    phone: form.value.phone.replace(/\s+/g, '')
  })
  if (!profile.success) {
    toast.add({ title: profile.error.issues[0]?.message ?? 'Date invalide.', color: 'error' })
    return
  }
  isLoading.value = true
  try {
    await $fetch('/api/user', {
      method: 'PUT',
      body: profile.data
    })
    await refreshProfile()
    await refreshSession()
    toast.add({ title: 'Profil actualizat cu succes', color: 'success' })
  } catch (err) {
    toast.add({
      title: 'Eroare la actualizarea profilului',
      description: fetchFailure(err).message || 'Te rugam sa incerci din nou.',
      color: 'error'
    })
  } finally {
    isLoading.value = false
  }
}

// === Set a password (accounts that sign in only with Google) ===
// They have no current password, so the change form below can't work for
// them. The server emails a link instead.
const isSendingPasswordEmail = ref(false)

async function sendPasswordEmail() {
  isSendingPasswordEmail.value = true
  try {
    await $fetch('/api/user/password-email', { method: 'POST' })
    toast.add({
      title: 'Email trimis',
      description: 'Linkul este valabil o ora.',
      color: 'success'
    })
  } catch (err) {
    toast.add({
      title: 'Emailul nu a fost trimis',
      description: fetchFailure(err).message || 'Te rugam sa incerci din nou.',
      color: 'error'
    })
  } finally {
    isSendingPasswordEmail.value = false
  }
}

// === Password change ===
const passwordForm = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
})
const passwordError = ref<string | null>(null)
const isPasswordSaving = ref(false)

const passwordDirty = computed(
  () =>
    !!passwordForm.value.currentPassword ||
    !!passwordForm.value.newPassword ||
    !!passwordForm.value.confirmPassword
)

async function savePassword() {
  passwordError.value = null

  if (!passwordForm.value.currentPassword) {
    passwordError.value = 'Introdu parola curenta.'
    return
  }
  const newPassword = newPasswordSchema.safeParse(passwordForm.value.newPassword)
  if (!newPassword.success) {
    passwordError.value = newPassword.error.issues[0]?.message ?? 'Parola noua este invalida.'
    return
  }
  if (passwordForm.value.newPassword !== passwordForm.value.confirmPassword) {
    passwordError.value = 'Parolele noi nu coincid.'
    return
  }
  if (passwordForm.value.newPassword === passwordForm.value.currentPassword) {
    passwordError.value = 'Noua parola nu poate fi identica cu cea curenta.'
    return
  }

  isPasswordSaving.value = true
  try {
    await $fetch('/api/user/password', {
      method: 'PUT',
      body: {
        currentPassword: passwordForm.value.currentPassword,
        newPassword: passwordForm.value.newPassword
      }
    })
    passwordForm.value = { currentPassword: '', newPassword: '', confirmPassword: '' }
    toast.add({ title: 'Parola a fost actualizata', color: 'success' })
  } catch (err) {
    passwordError.value = fetchFailure(err).message || 'Nu am putut actualiza parola.'
  } finally {
    isPasswordSaving.value = false
  }
}
</script>

<template>
  <div class="divide-y divide-default">
    <section
      aria-labelledby="account-profile-title"
      class="grid gap-6 pb-8 lg:grid-cols-[16rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id="account-profile-title" class="text-base font-semibold text-highlighted">
          Date personale
        </h2>
        <p class="mt-1 text-sm text-pretty text-muted">
          Folosite pentru precompletarea comenzilor si comunicare.
        </p>
        <p v-if="userProfile?.email" class="mt-3 text-sm font-medium text-default">
          {{ userProfile.email }}
        </p>
      </div>

      <form class="max-w-lg space-y-4" @submit.prevent="saveProfile">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UFormField label="Prenume" name="firstName" required>
            <UInput
              v-model="form.firstName"
              autocomplete="given-name"
              size="lg"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField label="Nume" name="lastName" required>
            <UInput
              v-model="form.lastName"
              autocomplete="family-name"
              size="lg"
              class="w-full"
              required
            />
          </UFormField>
        </div>

        <UFormField label="Numar de telefon" name="phone">
          <UInput
            v-model="form.phone"
            v-maska="'#### ### ###'"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            size="lg"
            class="w-full"
          />
        </UFormField>

        <div class="pt-1">
          <UButton
            type="submit"
            size="lg"
            class="min-h-11"
            :loading="isLoading"
            :disabled="!isDirty || isLoading"
          >
            Salveaza
          </UButton>
        </div>
      </form>
    </section>

    <section
      v-if="userProfile && !userProfile.hasPassword"
      aria-labelledby="account-set-password-title"
      class="grid gap-6 pt-8 lg:grid-cols-[16rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id="account-set-password-title" class="text-base font-semibold text-highlighted">
          Seteaza o parola
        </h2>
        <p class="mt-1 text-sm text-muted">Acum te autentifici doar cu Google.</p>
      </div>
      <div class="max-w-lg">
        <p class="text-sm text-default">
          Iti putem trimite un link pe email ca sa adaugi o parola contului tau.
        </p>
        <UButton
          color="neutral"
          variant="outline"
          size="lg"
          class="mt-4 min-h-11 bg-white"
          :loading="isSendingPasswordEmail"
          :disabled="isSendingPasswordEmail"
          @click="sendPasswordEmail"
        >
          Trimite link pe email
        </UButton>
      </div>
    </section>

    <section
      v-else
      aria-labelledby="account-password-title"
      class="grid gap-6 pt-8 lg:grid-cols-[16rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id="account-password-title" class="text-base font-semibold text-highlighted">
          Schimba parola
        </h2>
        <p class="mt-1 text-sm text-pretty text-muted">
          Cel putin 8 caractere, o litera mare si o cifra.
        </p>
      </div>

      <form class="max-w-lg space-y-4" @submit.prevent="savePassword">
        <UFormField label="Parola curenta" name="currentPassword" required>
          <PasswordInput
            v-model="passwordForm.currentPassword"
            autocomplete="current-password"
            size="lg"
            class="w-full"
            required
          />
        </UFormField>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UFormField label="Parola noua" name="newPassword" required>
            <PasswordInput
              v-model="passwordForm.newPassword"
              autocomplete="new-password"
              size="lg"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField label="Confirmare parola" name="confirmPassword" required>
            <PasswordInput
              v-model="passwordForm.confirmPassword"
              autocomplete="new-password"
              size="lg"
              class="w-full"
              required
            />
          </UFormField>
        </div>

        <p v-if="passwordError" role="alert" class="text-sm text-error">{{ passwordError }}</p>

        <div class="pt-1">
          <UButton
            type="submit"
            color="neutral"
            variant="outline"
            size="lg"
            class="min-h-11 bg-white"
            :loading="isPasswordSaving"
            :disabled="!passwordDirty || isPasswordSaving"
          >
            Actualizeaza parola
          </UButton>
        </div>
      </form>
    </section>
  </div>
</template>
