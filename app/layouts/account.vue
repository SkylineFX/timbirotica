<script setup lang="ts">
// Account section layout (section 10): page title + single-row underlined tab
// navigation (horizontally scrollable on phones via scroll-row, no duplicate
// vertical/horizontal tab bars).
const route = useRoute()

type AccountPage = 'user' | 'user-addresses' | 'user-companies' | 'user-orders'
const tabs: { label: string; to: { name: AccountPage }; value: AccountPage }[] = [
  { label: 'General', to: { name: 'user' }, value: 'user' },
  { label: 'Adrese', to: { name: 'user-addresses' }, value: 'user-addresses' },
  { label: 'Companii', to: { name: 'user-companies' }, value: 'user-companies' },
  { label: 'Comenzi', to: { name: 'user-orders' }, value: 'user-orders' }
]

const activeTab = computed<AccountPage>(
  () => tabs.find((t) => t.value === route.name)?.value ?? 'user'
)
</script>

<template>
  <NuxtLayout name="default">
    <UContainer class="flex w-full max-w-5xl flex-1 flex-col py-8 lg:py-12">
      <h1 class="text-3xl font-bold text-highlighted">Contul meu</h1>

      <nav aria-label="Sectiuni cont" class="mt-5 mb-8 border-b border-default">
        <ul class="scroll-row flex gap-2">
          <li v-for="item in tabs" :key="item.value" class="shrink-0">
            <NuxtLink
              :to="item.to"
              class="flex min-h-11 items-center px-3 text-sm whitespace-nowrap transition-colors"
              :class="
                activeTab === item.value
                  ? 'font-semibold text-primary shadow-[inset_0_-2px_0_var(--color-brand-600)]'
                  : 'text-muted hover:text-highlighted'
              "
              :aria-current="activeTab === item.value ? 'page' : undefined"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <slot />
    </UContainer>
  </NuxtLayout>
</template>
