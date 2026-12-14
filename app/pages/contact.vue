<script setup lang="ts">
import type { z } from 'zod'
import { contactFormSchema } from '~~/shared/schemas/contact'
import type { FormSubmitEvent } from '#ui/types'
import { fetchFailure } from '~~/shared/utils/fetchFailure'

useSeoMeta({
  title: 'Contact',
  description: 'Contacteaza echipa Timbirotica. Vezi datele companiei si programul de suport.',
  ogTitle: 'Contact · Timbirotica',
  ogDescription: 'Contacteaza echipa Timbirotica. Vezi datele companiei si programul de suport.'
})

type Schema = z.output<typeof contactFormSchema>

const state = reactive({
  name: '',
  email: '',
  subject: '',
  message: ''
})

const companyFacts = [
  { label: 'Denumire legala', value: 'Eurotimalex SRL', mono: false },
  { label: 'CUI', value: 'RO18034200', mono: true },
  { label: 'Nr. Reg. Com.', value: 'J2005017160400', mono: true },
  { label: 'Cod CAEN', value: '4791', mono: true },
  {
    label: 'Sediu si ridicare',
    value: 'Strada Drumul Taberei Nr. 92, Bloc C7, Sc. F, Et. 4, Ap. 216, Sector 6, Bucuresti',
    mono: false
  }
]

const toast = useToast()
const isLoading = ref(false)
const turnstileToken = ref('')
const turnstile = useTemplateRef('turnstile')

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
  isLoading.value = true

  try {
    await $fetch('/api/contact', {
      method: 'POST',
      body: { ...event.data, turnstileToken: turnstileToken.value }
    })
    toast.add({
      title: 'Mesaj trimis cu succes',
      description: 'Iti raspundem in cel mai scurt timp posibil.',
      color: 'success'
    })
    state.name = ''
    state.email = ''
    state.subject = ''
    state.message = ''
  } catch (err) {
    toast.add({
      title: 'A aparut o eroare',
      description: fetchFailure(err).message || 'Incearca din nou mai tarziu.',
      color: 'error'
    })
  } finally {
    turnstileToken.value = ''
    turnstile.value?.reset()
    isLoading.value = false
  }
}
</script>

<template>
  <UContainer class="max-w-5xl py-8 lg:py-12">
    <header class="mb-8 border-b border-default pb-6">
      <h1 class="text-3xl font-bold text-highlighted lg:text-4xl">Contact</h1>
      <p class="mt-2 max-w-[60ch] text-base text-pretty text-muted">
        Ai o intrebare despre o comanda sau un produs? Scrie-ne mai jos sau suna-ne direct.
      </p>
    </header>

    <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
      <section aria-labelledby="contact-form-title">
        <h2 id="contact-form-title" class="text-xl font-semibold text-highlighted">
          Trimite un mesaj
        </h2>
        <p class="mt-1 text-sm text-muted">Raspundem in 1-2 zile lucratoare.</p>

        <UForm :schema="contactFormSchema" :state="state" class="mt-6 space-y-4" @submit="onSubmit">
          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField label="Nume complet" name="name" required>
              <UInput
                v-model="state.name"
                autocomplete="name"
                placeholder="Ion Popescu"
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
          </div>

          <UFormField label="Subiect" name="subject" required>
            <UInput
              v-model="state.subject"
              placeholder="Ex: Intrebare despre comanda #233B6E79"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Mesaj" name="message" required>
            <UTextarea
              v-model="state.message"
              :rows="5"
              placeholder="Cu ce te putem ajuta?"
              class="w-full"
            />
          </UFormField>

          <div class="flex justify-center pt-1 sm:justify-start">
            <NuxtTurnstile ref="turnstile" v-model="turnstileToken" />
          </div>

          <div class="pt-1">
            <UButton
              type="submit"
              size="lg"
              :loading="isLoading"
              class="min-h-11 w-full justify-center px-6 sm:w-auto"
            >
              Trimite mesajul
            </UButton>
          </div>
        </UForm>
      </section>

      <aside
        class="space-y-8 border-t border-default pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10"
      >
        <section aria-labelledby="contact-support-title">
          <h2 id="contact-support-title" class="text-base font-semibold text-highlighted">
            Suport clienti
          </h2>
          <dl class="mt-3 space-y-3 text-sm">
            <div>
              <dt class="text-xs text-muted">Telefon</dt>
              <dd class="mt-0.5">
                <a
                  href="tel:0751022882"
                  class="inline-flex min-h-11 items-center font-semibold text-highlighted transition-colors hover:text-primary sm:min-h-0"
                >
                  0751 022 882
                </a>
                <span class="block text-xs text-muted">Luni - Vineri, 09:00 - 18:00</span>
              </dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Email</dt>
              <dd class="mt-0.5">
                <a
                  href="mailto:eurotimalex@yahoo.com"
                  class="inline-flex min-h-11 items-center font-semibold text-highlighted transition-colors hover:text-primary sm:min-h-0"
                >
                  eurotimalex@yahoo.com
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="contact-company-title" class="border-t border-default pt-6">
          <h2 id="contact-company-title" class="text-base font-semibold text-highlighted">
            Date companie
          </h2>
          <dl class="mt-3 space-y-2.5 text-sm">
            <div v-for="fact in companyFacts" :key="fact.label">
              <dt class="text-xs text-muted">{{ fact.label }}</dt>
              <dd
                class="mt-0.5 text-highlighted"
                :class="fact.mono ? 'font-mono font-medium' : 'font-medium'"
              >
                {{ fact.value }}
              </dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  </UContainer>
</template>
