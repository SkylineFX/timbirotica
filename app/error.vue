<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const statusCode = computed(() => props.error?.statusCode || 500)
const is404 = computed(() => statusCode.value === 404)

useHead({
  titleTemplate: (title) =>
    title ? `${title} · Timbirotica` : 'Timbirotica · Articole de birotica si papetarie',
  bodyAttrs: {
    class: 'bg-page min-h-screen'
  }
})

useSeoMeta({
  title: () => (is404.value ? 'Pagina nu a fost gasita' : 'Eroare neasteptata')
})

const router = useRouter()
const hrefFor = (name: 'index' | 'c' | 'contact') => router.resolve({ name }).href
</script>

<template>
  <UApp :toaster="{ duration: 2500 }" :locale="uiLocale">
    <NuxtLayout name="default">
      <UContainer class="flex max-w-xl flex-1 flex-col justify-center py-12 lg:py-20">
        <p class="font-mono text-xs font-semibold tracking-wider text-muted uppercase">
          Eroare {{ statusCode }}
        </p>

        <h1 class="mt-2 text-3xl font-bold text-balance text-highlighted lg:text-4xl">
          {{ is404 ? 'Pagina nu a fost gasita' : 'Ceva nu a mers cum trebuie' }}
        </h1>

        <p class="mt-3 text-base text-pretty text-default">
          <template v-if="is404">
            Adresa pe care ai accesat-o nu exista sau a fost mutata. Verifica linkul sau alege o
            pagina de mai jos.
          </template>
          <template v-else>
            A aparut o eroare de server. Incearca din nou in cateva momente, iar daca problema
            persista, da-ne un semn.
          </template>
        </p>

        <div class="mt-6 flex flex-col gap-3 sm:flex-row">
          <UButton
            :to="hrefFor('index')"
            external
            size="lg"
            color="primary"
            variant="solid"
            icon="i-lucide-home"
            class="min-h-11 justify-center"
          >
            Inapoi acasa
          </UButton>
          <UButton
            v-if="is404"
            :to="hrefFor('c')"
            external
            size="lg"
            color="neutral"
            variant="outline"
            icon="i-lucide-layout-grid"
            class="min-h-11 justify-center bg-white"
          >
            Toate categoriile
          </UButton>
          <UButton
            v-else
            :to="hrefFor('contact')"
            external
            size="lg"
            color="neutral"
            variant="outline"
            icon="i-lucide-mail"
            class="min-h-11 justify-center bg-white"
          >
            Contacteaza-ne
          </UButton>
        </div>

        <p class="mt-8 border-t border-default pt-5 text-sm text-muted">
          <span>Ai nevoie de ajutor? Suna-ne la </span>
          <a
            href="tel:+40751022882"
            class="font-semibold whitespace-nowrap text-primary hover:underline"
            >0751 022 882</a
          >
          <span> (Luni - Vineri, 9-18) sau </span>
          <a :href="hrefFor('contact')" class="font-semibold text-primary hover:underline"
            >scrie-ne</a
          >.
        </p>
      </UContainer>
    </NuxtLayout>
  </UApp>
</template>
