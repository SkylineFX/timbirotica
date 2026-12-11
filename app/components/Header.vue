<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { FREE_SHIPPING_THRESHOLD } from '~~/shared/constants/order'
import type { CategoryNode } from '~~/shared/utils/categoryTree'
import { isSearchLongEnough } from '~~/shared/utils/search'

const { loggedIn, clear, user } = useUserSession()
const { cartItems, total, isCartOpen, isLoading } = useCart()
const { isFavoritesOpen, favorites } = useFavorites()
const { data: categoryTree } = useCategoryTree()
const categories = computed<CategoryNode[]>(() => categoryTree.value ?? [])

const route = useRoute()
const searchQuery = ref('')

// Two menus: the categories panel under the bar on a computer, and the
// full-screen menu on a phone, which shows one category's subcategories at a
// time (level).
const isMegaOpen = ref(false)
const isNavOpen = ref(false)
const level = ref<CategoryNode>()
const megaToggle = useTemplateRef('megaToggle')

function closeAll() {
  isMegaOpen.value = false
  isNavOpen.value = false
  level.value = undefined
}

// The panel closes when the focus moves on to something outside the header,
// such as with Tab past its last link. A click on the page moves the focus to
// nothing (relatedTarget null): the backdrop closes the panel then.
const headerEl = useTemplateRef('headerEl')
function onHeaderFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && !headerEl.value?.contains(next)) isMegaOpen.value = false
}

function closeMega() {
  if (!isMegaOpen.value) return
  isMegaOpen.value = false
  megaToggle.value?.$el.focus()
}

const performSearch = async () => {
  // A search too short is not run (SEARCH_MIN_LENGTH, shared/utils/search.ts).
  if (!isSearchLongEnough(searchQuery.value)) return
  closeAll()
  await navigateTo({
    name: 'search',
    query: { q: searchQuery.value.trim() }
  })
}

watch(
  () => route.path,
  () => {
    closeAll()
    isCartOpen.value = false
    isFavoritesOpen.value = false
  }
)

// The box shows the search on the search page, also one opened from a link or
// with Back, and empties on any other page. A filter, sort or page change on
// the same page leaves it alone.
const shownSearch = computed(() => {
  if (route.name !== 'search') return { key: `page:${route.path}`, text: '' }
  const q = route.query.q
  const text = typeof q === 'string' ? q : ''
  return { key: `search:${text}`, text }
})
watch(
  () => shownSearch.value.key,
  () => {
    searchQuery.value = shownSearch.value.text
  },
  { immediate: true }
)

// The top-level category of the page shown: a category page or a product
// page, whose address names the product's category. The bar marks it, and the
// panel opens on it.
const currentTopId = computed(() => {
  const slug =
    route.name === 'c-slug'
      ? route.params.slug
      : route.name === 'c-category-slug'
        ? route.params.category
        : undefined
  if (typeof slug !== 'string') return undefined
  const to = `/c/${slug}`
  return categories.value.find((c) => c.to === to || c.children.some((sub) => sub.to === to))?.id
})

// The categories with a place in the bar, among the biggest. Change the list
// here; the panel behind "Toate categoriile" always lists all of them.
const BAR_CATEGORY_SLUGS = [
  'instrumente-de-scris',
  'articole-birou',
  'organizare-si-arhivare',
  'produse-scolare',
  'arta-si-grafica'
]
const barCategories = computed(() =>
  BAR_CATEGORY_SLUGS.map((slug) => categories.value.find((c) => c.to === `/c/${slug}`)).filter(
    (c) => c !== undefined
  )
)

// The category whose subcategories the panel shows: pointing at one, or
// moving the focus to it, picks it.
const pickedId = ref<number>()
const picked = computed(
  () => categories.value.find((c) => c.id === pickedId.value) ?? categories.value[0]
)
function toggleMega() {
  if (!isMegaOpen.value) pickedId.value = currentTopId.value ?? categories.value[0]?.id
  isMegaOpen.value = !isMegaOpen.value
}
function pick(id: number) {
  pickedId.value = id
}
// Up and Down in the panel's category list: pick the next one and focus it,
// stopping at either end.
function movePick(step: number) {
  const list = categories.value
  const from = list.findIndex((c) => c.id === picked.value?.id)
  const next = list[Math.min(Math.max(from + step, 0), list.length - 1)]
  if (!next) return
  pick(next.id)
  document.getElementById(`header-tab-${next.id}`)?.focus()
}

function openNav() {
  level.value = undefined
  isNavOpen.value = true
}
function openLevel(node: CategoryNode) {
  level.value = node
}
function backLevel() {
  level.value = undefined
}

async function logout() {
  // Save cart edits still waiting while the session is valid.
  await saveCartEdits()
  await clear()
  await navigateTo({ name: 'user-login' })
}

const loggedOutItems: DropdownMenuItem[][] = [
  [
    {
      label: 'Autentificare',
      icon: 'i-lucide-log-in',
      to: { name: 'user-login' }
    },
    {
      label: 'Inregistrare',
      icon: 'i-lucide-user-plus',
      to: { name: 'user-register' }
    }
  ]
]

const loggedInItems = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: 'Salut ' + (user.value?.firstName || 'Client'),
      disabled: true,
      class: 'font-semibold text-highlighted'
    }
  ],
  [
    {
      label: 'Detalii cont',
      icon: 'i-lucide-user',
      to: { name: 'user' }
    },
    {
      label: 'Adrese',
      icon: 'i-lucide-map-pin',
      to: { name: 'user-addresses' }
    },
    {
      label: 'Companii',
      icon: 'i-lucide-building-2',
      to: { name: 'user-companies' }
    },
    {
      label: 'Comenzile mele',
      icon: 'i-lucide-package',
      to: { name: 'user-orders' }
    }
  ],
  [
    {
      label: 'Deconectare',
      color: 'error',
      icon: 'i-lucide-log-out',
      onSelect: logout
    }
  ]
])

const dropdownItems = computed<DropdownMenuItem[][]>(() =>
  loggedIn.value ? loggedInItems.value : loggedOutItems
)

const promises = [
  { icon: 'i-lucide-truck', text: `Livrare gratuita de la ${FREE_SHIPPING_THRESHOLD} lei` },
  { icon: 'i-lucide-store', text: 'Ridicare personala, Sector 6' }
]

// Account, favorites and cart: an icon with its name under it on a computer,
// the icon alone on a phone; at least 44 px either way.
const iconButton =
  'relative min-h-11 min-w-12 flex-col justify-center gap-0.5 px-2 py-1 text-xs font-normal text-highlighted hover:text-primary'
const iconButtonUi = { leadingIcon: 'size-6' }
</script>

<template>
  <!-- The promise strip scrolls away; the header under it stays at the top. -->
  <div class="hidden bg-paper-900 text-xs text-paper-200 lg:block">
    <UContainer class="flex h-8 max-w-7xl items-center justify-between">
      <ul class="flex gap-6" aria-label="De ce Timbirotica">
        <li v-for="p in promises" :key="p.text" class="flex items-center gap-1.5">
          <UIcon :name="p.icon" class="size-4" />{{ p.text }}
        </li>
      </ul>
      <div class="flex items-center gap-6">
        <a href="tel:+40751022882" class="flex items-center gap-1.5 hover:underline">
          <UIcon name="i-lucide-phone" class="size-4" />
          <span class="font-semibold whitespace-nowrap text-white">0751 022 882 </span>
          <span>Luni - Vineri, 9-18</span>
        </a>
        <NuxtLink :to="{ name: 'contact' }" class="hover:underline">Contact</NuxtLink>
      </div>
    </UContainer>
  </div>
  <div class="bg-paper-900 px-4 py-1.5 text-center text-xs text-paper-100 lg:hidden">
    <span class="whitespace-nowrap">{{ promises[0]!.text }} · </span>
    <a href="tel:+40751022882" class="whitespace-nowrap">
      <span class="font-semibold text-white underline">0751 022 882</span>
      <span> (L-V, 9-18)</span>
    </a>
  </div>

  <header
    ref="headerEl"
    class="sticky top-0 z-50 border-b border-default bg-white"
    @keydown.escape="closeMega"
    @focusout="onHeaderFocusOut"
  >
    <!-- Menu (phone), logo, search, account, favorites, cart. On a phone the
         search wraps onto its own row under them. -->
    <UContainer
      class="flex max-w-7xl flex-wrap items-center gap-x-1 gap-y-3 py-3 lg:h-18 lg:flex-nowrap lg:gap-x-6 lg:py-0"
    >
      <UButton
        icon="i-lucide-menu"
        color="neutral"
        variant="ghost"
        size="xl"
        class="-ml-2 lg:hidden"
        aria-label="Meniu"
        :aria-expanded="isNavOpen"
        @click="openNav"
      />
      <NuxtLink :to="{ name: 'index' }" class="mr-auto shrink-0 lg:mr-0">
        <NuxtImg src="/logo.svg" alt="Timbirotica" class="h-6 w-auto lg:h-8" />
      </NuxtLink>

      <div class="order-last w-full lg:order-none lg:max-w-2xl lg:flex-1">
        <SearchInput v-model="searchQuery" @search="performSearch" />
      </div>

      <div class="flex items-center lg:ml-auto">
        <UDropdownMenu :items="dropdownItems" :ui="{ content: 'w-48' }">
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-user"
            aria-label="Contul meu"
            :class="iconButton"
            :ui="iconButtonUi"
          >
            <span class="hidden lg:block">Cont</span>
          </UButton>
        </UDropdownMenu>

        <UButton
          v-if="user"
          color="neutral"
          variant="ghost"
          icon="i-lucide-heart"
          :aria-label="`Favorite (${favorites.length})`"
          :class="iconButton"
          :ui="iconButtonUi"
          @click="
            () => {
              isFavoritesOpen = true
            }
          "
        >
          <span class="hidden lg:block">Favorite</span>
          <span v-if="favorites.length > 0" class="header-count">{{ favorites.length }}</span>
        </UButton>

        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-shopping-cart"
          :aria-label="`Cosul meu (${cartItems.length})`"
          :class="iconButton"
          :ui="iconButtonUi"
          :loading="isLoading"
          @click="
            () => {
              isCartOpen = true
            }
          "
        >
          <span class="hidden lg:block">Cos</span>
          <span v-if="cartItems.length > 0" class="header-count">{{ cartItems.length }}</span>
        </UButton>
      </div>
    </UContainer>

    <!-- Category bar (computer) -->
    <nav class="hidden border-t border-default lg:block" aria-label="Categorii">
      <UContainer class="flex h-11 max-w-7xl items-stretch">
        <UButton
          ref="megaToggle"
          color="neutral"
          variant="ghost"
          icon="i-lucide-menu"
          trailing-icon="i-lucide-chevron-down"
          class="shrink-0 rounded-none px-4 font-semibold"
          :class="
            isMegaOpen
              ? 'bg-paper-900 text-white hover:bg-paper-900'
              : 'bg-elevated text-highlighted hover:bg-accented'
          "
          :ui="{ trailingIcon: isMegaOpen ? 'rotate-180' : '' }"
          aria-controls="header-categories"
          :aria-expanded="isMegaOpen"
          @click="toggleMega"
        >
          Toate categoriile
        </UButton>
        <!-- Categories panel: every category on the left, the picked one's
             subcategories on the right. Right after its button, so Tab goes
             into it; it is placed under the whole header (the sticky header
             is its positioned parent). -->
        <div
          v-if="isMegaOpen"
          id="header-categories"
          class="absolute inset-x-0 top-full hidden max-h-[calc(100vh-8rem)] overflow-y-auto border-b border-default bg-white shadow-lg lg:block"
        >
          <UContainer class="flex max-w-7xl">
            <!-- Tabs: Tab reaches the picked category, Up and Down move
                 between them, the next Tab goes into its subcategories. -->
            <ul
              role="tablist"
              aria-orientation="vertical"
              aria-label="Categorii"
              class="w-80 shrink-0 border-r border-default bg-page py-2"
              @keydown.down.prevent="movePick(1)"
              @keydown.up.prevent="movePick(-1)"
              @keydown.home.prevent="movePick(-categories.length)"
              @keydown.end.prevent="movePick(categories.length)"
            >
              <li v-for="cat in categories" :key="cat.id" role="presentation">
                <button
                  :id="`header-tab-${cat.id}`"
                  type="button"
                  role="tab"
                  :aria-selected="cat.id === picked?.id"
                  aria-controls="header-subcategories"
                  :tabindex="cat.id === picked?.id ? 0 : -1"
                  class="flex h-9 w-full items-center justify-between px-4 text-left text-sm text-highlighted"
                  :class="
                    cat.id === picked?.id
                      ? 'bg-white font-semibold shadow-[inset_3px_0_0_var(--color-brand-500)]'
                      : 'hover:bg-elevated'
                  "
                  @mouseenter="pick(cat.id)"
                  @focus="pick(cat.id)"
                  @click="pick(cat.id)"
                >
                  {{ cat.label }}
                  <UIcon name="i-lucide-chevron-right" class="size-4 text-muted" />
                </button>
              </li>
            </ul>
            <div
              v-if="picked"
              id="header-subcategories"
              role="tabpanel"
              :aria-labelledby="`header-tab-${picked.id}`"
              class="min-w-0 flex-1 px-8 py-6"
            >
              <div
                class="mb-5 flex items-baseline justify-between gap-4 border-b border-default pb-3"
              >
                <h2 class="text-2xl font-semibold text-highlighted">{{ picked.label }}</h2>
                <NuxtLink
                  :to="picked.to"
                  class="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline"
                  @click="closeAll"
                >
                  Toate produsele
                  <UIcon name="i-lucide-arrow-right" class="size-4" />
                </NuxtLink>
              </div>
              <ul class="columns-3 gap-8">
                <li v-for="sub in picked.children" :key="sub.id" class="break-inside-avoid">
                  <NuxtLink
                    :to="sub.to"
                    class="block py-1.5 text-default hover:text-primary hover:underline"
                    @click="closeAll"
                  >
                    {{ sub.label }}
                  </NuxtLink>
                </li>
              </ul>
            </div>
          </UContainer>
        </div>
        <ul class="ml-2 flex min-w-0 flex-1 overflow-hidden">
          <!-- Five fit from 1280 px; under that, the first three (a cut-off or
               hidden link would still take the focus). -->
          <li
            v-for="(cat, index) in barCategories"
            :key="cat.id"
            class="shrink-0"
            :class="index < 3 ? 'flex' : 'hidden xl:flex'"
          >
            <NuxtLink
              :to="cat.to"
              class="flex items-center px-3 text-sm whitespace-nowrap text-highlighted hover:bg-elevated"
              :class="
                cat.id === currentTopId
                  ? 'font-semibold shadow-[inset_0_-3px_0_var(--color-brand-500)]'
                  : ''
              "
              :aria-current="cat.id === currentTopId ? 'true' : undefined"
            >
              {{ cat.label }}
            </NuxtLink>
          </li>
        </ul>
        <span class="mx-2 my-2.5 border-l border-default" aria-hidden="true" />
        <NuxtLink
          :to="{ name: 'brands' }"
          class="flex shrink-0 items-center px-3 text-sm text-highlighted hover:bg-elevated"
        >
          Producatori
        </NuxtLink>
        <NuxtLink
          :to="{ name: 'featured-products' }"
          class="flex shrink-0 items-center px-3 text-sm text-highlighted hover:bg-elevated"
        >
          Recomandate
        </NuxtLink>
      </UContainer>
    </nav>

    <!-- Phone menu: full screen; four shortcuts, then the categories, one
         level at a time. -->
    <USlideover
      v-model:open="isNavOpen"
      side="left"
      title="Meniu"
      :ui="{ content: 'max-w-none', title: 'text-lg', body: 'p-0 sm:p-0' }"
    >
      <template #title>
        <UButton
          v-if="level"
          color="neutral"
          variant="ghost"
          icon="i-lucide-arrow-left"
          class="-ml-2 text-base font-semibold"
          @click="backLevel"
        >
          {{ level.label }}
        </UButton>
        <span v-else>Meniu</span>
      </template>
      <template #body>
        <template v-if="!level">
          <div class="grid grid-cols-2 gap-2 p-4">
            <UButton
              :to="{ name: 'featured-products' }"
              color="neutral"
              variant="outline"
              icon="i-lucide-star"
              class="h-12"
              @click="closeAll"
            >
              Recomandate
            </UButton>
            <UButton
              :to="{ name: 'brands' }"
              color="neutral"
              variant="outline"
              icon="i-lucide-tag"
              class="h-12"
              @click="closeAll"
            >
              Producatori
            </UButton>
            <UButton
              :to="{ name: 'user-orders' }"
              color="neutral"
              variant="outline"
              icon="i-lucide-package"
              class="h-12"
              @click="closeAll"
            >
              Comenzile mele
            </UButton>
            <UButton
              :to="{ name: 'contact' }"
              color="neutral"
              variant="outline"
              icon="i-lucide-mail"
              class="h-12"
              @click="closeAll"
            >
              Contact
            </UButton>
          </div>
          <h2 class="px-4 pt-2 pb-1 text-sm font-semibold text-muted">Categorii</h2>
          <ul>
            <li v-for="cat in categories" :key="cat.id" class="border-b border-default">
              <UButton
                v-if="cat.children.length > 0"
                color="neutral"
                variant="ghost"
                trailing-icon="i-lucide-chevron-right"
                class="h-12 w-full justify-between rounded-none px-4 text-base font-normal"
                @click="openLevel(cat)"
              >
                {{ cat.label }}
              </UButton>
              <UButton
                v-else
                :to="cat.to"
                color="neutral"
                variant="ghost"
                class="h-12 w-full rounded-none px-4 text-base font-normal"
                @click="closeAll"
              >
                {{ cat.label }}
              </UButton>
            </li>
          </ul>
        </template>
        <ul v-else>
          <li class="border-b border-default">
            <UButton
              :to="level.to"
              color="primary"
              variant="ghost"
              class="h-12 w-full rounded-none px-4 text-base font-semibold"
              @click="closeAll"
            >
              Toate produsele din {{ level.label }}
            </UButton>
          </li>
          <li v-for="sub in level.children" :key="sub.id" class="border-b border-default">
            <UButton
              :to="sub.to"
              color="neutral"
              variant="ghost"
              class="h-12 w-full rounded-none px-4 text-base font-normal"
              @click="closeAll"
            >
              {{ sub.label }}
            </UButton>
          </li>
        </ul>
      </template>
    </USlideover>

    <!-- Cart Slideover (Right) -->
    <USlideover
      v-model:open="isCartOpen"
      side="right"
      title="Cosul meu"
      :ui="{ body: 'py-0 sm:py-0' }"
    >
      <template #body>
        <div v-if="cartItems.length === 0" class="p-8 text-center text-muted">Cosul este gol.</div>
        <div v-else class="w-full">
          <CartItem v-for="item in cartItems" :key="item.id || item.productId" :item="item" />
        </div>
      </template>

      <template #footer>
        <div class="flex w-full flex-col gap-2">
          <div class="flex w-full items-center justify-between">
            <span class="text-lg font-semibold">Subtotal:</span>
            <span class="text-lg font-semibold">{{ total.toFixed(2) }} RON</span>
          </div>
          <div class="flex w-full justify-end">
            <p class="text-xs text-muted">Preturile includ TVA</p>
          </div>
          <UButton
            color="primary"
            variant="subtle"
            :to="{ name: 'checkout' }"
            trailing-icon="i-lucide-arrow-right"
            block
            class="justify-between rounded-sm p-3"
            :disabled="cartItems.length === 0"
            @click="
              () => {
                isCartOpen = false
              }
            "
          >
            Continua spre livrare
          </UButton>
        </div>
      </template>
    </USlideover>

    <FavoritesSlideover />
  </header>
  <div
    v-if="isMegaOpen"
    class="fixed inset-0 z-40 hidden bg-black/20 lg:block"
    aria-hidden="true"
    @click="closeMega"
  />
</template>

<style scoped>
/* The count on the favorites and cart buttons: ink on the logo orange (6.5:1). */
.header-count {
  position: absolute;
  top: 0;
  left: calc(50% + 2px);
  display: flex;
  height: 1.25rem;
  min-width: 1.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: var(--color-brand-500);
  padding: 0 0.25rem;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1;
  color: var(--color-paper-950);
}
</style>
