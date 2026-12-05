<script setup lang="ts">
const route = useRoute()

// Each tab's value is its page's route name.
type AccountPage = 'user' | 'user-addresses' | 'user-companies' | 'user-orders'
const tabs: { label: string; icon: string; value: AccountPage }[] = [
  { label: 'General', icon: 'i-lucide-user', value: 'user' },
  { label: 'Adrese', icon: 'i-lucide-map-pin', value: 'user-addresses' },
  { label: 'Companii', icon: 'i-lucide-building-2', value: 'user-companies' },
  { label: 'Comenzi', icon: 'i-lucide-package', value: 'user-orders' }
]

const activeTab = computed<AccountPage>({
  get: () => tabs.find((t) => t.value === route.name)?.value ?? 'user',
  set: (name) => {
    navigateTo({ name })
  }
})
</script>

<template>
  <NuxtLayout name="default">
    <UContainer class="flex w-full max-w-5xl flex-1 flex-col py-8 lg:py-12">
      <h1 class="mb-6 text-2xl font-bold lg:text-3xl">Contul meu</h1>
      <!-- Vertical on phones, horizontal from md up. UTabs takes one fixed
           orientation, and the server can't know the screen width: choosing
           it in JavaScript rendered the phone tabs on the server, and desktop
           page loads kept them. Two tab bars let CSS choose instead. -->
      <UTabs
        v-model="activeTab"
        :items="tabs"
        variant="link"
        orientation="vertical"
        class="mb-6 md:hidden"
      />
      <UTabs
        v-model="activeTab"
        :items="tabs"
        variant="link"
        orientation="horizontal"
        class="mb-6 hidden md:flex"
      />
      <slot />
    </UContainer>
  </NuxtLayout>
</template>
