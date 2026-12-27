<script setup lang="ts">
import { FREE_SHIPPING_THRESHOLD } from '~~/shared/constants/order'
import type { CategoryNode } from '~~/shared/utils/categoryTree'
import { isSearchLongEnough } from '~~/shared/utils/search'

const { loggedIn, clear, user } = useUserSession()
const { cartItems, isCartOpen, isLoading } = useCart()
const { isFavoritesOpen, favorites } = useFavorites()
const { data: categoryTree } = useCategoryTree()
const categories = computed<CategoryNode[]>(() => categoryTree.value ?? [])

const route = useRoute()
const nuxtError = useError()
const isHome = computed(() => route.name === 'index' && !nuxtError.value)
const isHomeCategoriesVisible = useState('home-categories-visible', () => true)
const isDocked = computed(() => isHome.value && isHomeCategoriesVisible.value)
const searchQuery = ref('')

// Two menus: the categories panel under the bar on a computer, and the
// full-screen menu on a phone, which shows one category's subcategories at a
// time (level).
const isMegaOpen = ref(false)
const isNavOpen = ref(false)
const isAccountOpen = ref(false)
const level = ref<CategoryNode>()
// Kept populated while the mobile submenu slides out to the right so its rows
// don't vanish mid-transition; cleared when the slideover closes.
const shownLevel = ref<CategoryNode>()
const submenuPane = useTemplateRef<HTMLElement>('submenuPane')
const megaToggle = useTemplateRef('megaToggle')
const accountToggle = useTemplateRef('accountToggle')
const accountMenuRef = useTemplateRef('accountMenuRef')

function closeHeaderMenus() {
  isMegaOpen.value = false
  isAccountOpen.value = false
}

function closeAll() {
  closeHeaderMenus()
  isNavOpen.value = false
}

function onNavAfterLeave() {
  level.value = undefined
  shownLevel.value = undefined
}

function closeAccount(returnFocus = false) {
  if (!isAccountOpen.value) return
  isAccountOpen.value = false
  if (returnFocus) accountToggle.value?.$el.focus({ preventScroll: true })
}

function toggleAccount() {
  isMegaOpen.value = false
  isAccountOpen.value = !isAccountOpen.value
}

function onAccountFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && !accountMenuRef.value?.contains(next)) isAccountOpen.value = false
}

function onAccountOutsidePointerDown(event: PointerEvent) {
  const target = event.target
  if (target instanceof Node && !accountMenuRef.value?.contains(target)) {
    isAccountOpen.value = false
  }
}

watch(isAccountOpen, (open) => {
  if (!import.meta.client) return
  if (open) document.addEventListener('pointerdown', onAccountOutsidePointerDown)
  else document.removeEventListener('pointerdown', onAccountOutsidePointerDown)
})

// The panel closes when the focus moves on to something outside the header,
// such as with Tab past its last link. A click on the page moves the focus to
// nothing (relatedTarget null): the backdrop closes the panel then.
const headerEl = useTemplateRef('headerEl')
function onHeaderFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && !headerEl.value?.contains(next)) {
    isMegaOpen.value = false
    isAccountOpen.value = false
  }
}

// Publish the sticky header's real height so the phone filter bar,
// scroll-padding-top and the home hero observer stay aligned even if the
// header grows or wraps.
const headerHeight = useState('header-height', () => 0)
let headerObserver: ResizeObserver | null = null
onMounted(() => {
  const el = headerEl.value
  if (!el) return
  const sync = () => {
    const height = Math.round(el.getBoundingClientRect().height)
    if (height > 0) {
      headerHeight.value = height
      document.documentElement.style.setProperty('--header-h', `${height}px`)
    }
  }
  sync()
  if (typeof ResizeObserver !== 'undefined') {
    headerObserver = new ResizeObserver(sync)
    headerObserver.observe(el)
  }
})
onUnmounted(() => {
  headerObserver?.disconnect()
  headerObserver = null
  document.removeEventListener('pointerdown', onAccountOutsidePointerDown)
})

function closeMega() {
  if (!isMegaOpen.value) return
  isMegaOpen.value = false
  megaToggle.value?.$el.focus({ preventScroll: true })
}

function onHeaderEscape() {
  if (isAccountOpen.value) {
    closeAccount(true)
    return
  }
  closeMega()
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
  if (isDocked.value) return
  isAccountOpen.value = false
  if (!isMegaOpen.value) pickedId.value = currentTopId.value ?? categories.value[0]?.id
  isMegaOpen.value = !isMegaOpen.value
}
// Close the mega-menu if the user scrolls back up while on /, so it never
// stacks over the docked #home-categories column.
watch(isDocked, (docked) => {
  if (docked) isMegaOpen.value = false
})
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
  isAccountOpen.value = false
  level.value = undefined
  shownLevel.value = undefined
  isNavOpen.value = true
}
function openLevel(node: CategoryNode) {
  shownLevel.value = node
  level.value = node
  nextTick(() => {
    if (submenuPane.value) submenuPane.value.scrollTop = 0
  })
}
function backLevel() {
  level.value = undefined
}

async function logout() {
  isAccountOpen.value = false
  // Save cart edits still waiting while the session is valid.
  await saveCartEdits()
  await clear()
  await navigateTo({ name: 'user-login' })
}

const accountLinks = [
  { label: 'Detalii cont', icon: 'i-lucide-user', to: { name: 'user' } },
  { label: 'Adrese', icon: 'i-lucide-map-pin', to: { name: 'user-addresses' } },
  { label: 'Companii', icon: 'i-lucide-building-2', to: { name: 'user-companies' } },
  { label: 'Comenzile mele', icon: 'i-lucide-package', to: { name: 'user-orders' } }
] as const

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
  <div class="bg-paper-900 px-4 py-0.5 text-center text-xs text-paper-100 lg:hidden">
    <span class="whitespace-nowrap">{{ promises[0]!.text }} · </span>
    <a href="tel:+40751022882" class="inline-flex min-h-8 items-center whitespace-nowrap">
      <span class="font-semibold text-white underline">0751 022 882</span>
      <span>&nbsp;(L-V, 9-18)</span>
    </a>
  </div>

  <header
    ref="headerEl"
    class="sticky top-0 z-50 border-b border-default bg-white"
    @keydown.escape="onHeaderEscape"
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
        class="-ml-2 size-11 justify-center lg:hidden"
        aria-label="Meniu"
        :aria-expanded="isNavOpen"
        @click="openNav"
      />
      <NuxtLink :to="{ name: 'index' }" class="mr-auto shrink-0 lg:mr-0">
        <NuxtImg src="/logo.svg" alt="Timbirotica" class="h-6 w-auto lg:h-8" />
      </NuxtLink>

      <div
        class="order-last w-full lg:order-none lg:max-w-2xl lg:flex-1"
        @focusin="closeHeaderMenus"
      >
        <SearchInput v-model="searchQuery" @search="performSearch" />
      </div>

      <div class="flex items-center lg:relative lg:ml-auto lg:h-full">
        <div ref="accountMenuRef" class="flex items-center lg:h-full" @focusout="onAccountFocusOut">
          <UButton
            ref="accountToggle"
            color="neutral"
            variant="ghost"
            icon="i-lucide-user"
            aria-label="Contul meu"
            aria-haspopup="true"
            aria-controls="header-account-menu"
            :aria-expanded="isAccountOpen"
            :class="[iconButton, isAccountOpen ? 'bg-elevated text-primary' : '']"
            :ui="iconButtonUi"
            @click="toggleAccount"
          >
            <span class="hidden lg:block">Cont</span>
          </UButton>

          <Transition name="header-popover">
            <div
              v-if="isAccountOpen"
              id="header-account-menu"
              class="absolute inset-x-0 top-full z-70 mt-px overflow-hidden border-b border-default bg-white shadow-md lg:inset-x-auto lg:right-0 lg:w-64 lg:rounded-b-sm lg:border lg:border-t-0 lg:shadow-sm"
            >
              <template v-if="loggedIn">
                <div class="border-b border-default bg-page px-4 py-3">
                  <p class="truncate text-sm font-semibold text-highlighted">
                    Salut {{ user?.firstName || 'Client' }}
                  </p>
                </div>
                <ul class="py-1.5">
                  <li v-for="link in accountLinks" :key="link.label">
                    <NuxtLink
                      :to="link.to"
                      class="group flex items-center gap-3 px-4 py-2.5 text-sm text-highlighted transition-colors hover:bg-elevated hover:text-primary"
                      @click="closeAccount()"
                    >
                      <UIcon
                        :name="link.icon"
                        class="size-4 shrink-0 text-muted transition-colors group-hover:text-primary"
                        aria-hidden="true"
                      />
                      <span>{{ link.label }}</span>
                    </NuxtLink>
                  </li>
                </ul>
                <div class="border-t border-default py-1.5">
                  <button
                    type="button"
                    class="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-sm text-error transition-colors hover:bg-error/10"
                    @click="logout"
                  >
                    <UIcon name="i-lucide-log-out" class="size-4 shrink-0" aria-hidden="true" />
                    <span>Deconectare</span>
                  </button>
                </div>
              </template>
              <div v-else class="flex flex-col gap-2.5 p-4">
                <UButton
                  :to="{ name: 'user-login' }"
                  size="md"
                  block
                  class="min-h-10 justify-center"
                  @click="closeAccount()"
                >
                  Autentificare
                </UButton>
                <UButton
                  :to="{ name: 'user-register' }"
                  color="neutral"
                  variant="outline"
                  size="md"
                  block
                  class="min-h-10 justify-center"
                  @click="closeAccount()"
                >
                  Inregistrare
                </UButton>
              </div>
            </div>
          </Transition>
        </div>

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
              closeHeaderMenus()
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
              closeHeaderMenus()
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
          class="shrink-0 rounded-none px-4 font-semibold"
          :class="
            isDocked
              ? 'bg-page text-highlighted hover:bg-page disabled:cursor-default disabled:bg-page disabled:opacity-100 hover:disabled:bg-page'
              : isMegaOpen
                ? 'bg-paper-900 text-white hover:bg-paper-900'
                : 'bg-elevated text-highlighted hover:bg-accented'
          "
          :disabled="isDocked"
          :aria-controls="
            isDocked ? 'home-categories' : isMegaOpen ? 'header-categories' : undefined
          "
          :aria-expanded="isDocked ? undefined : isMegaOpen"
          @click="toggleMega"
        >
          <span>Toate categoriile</span>
          <span
            class="chevron-slot"
            :class="isDocked ? 'chevron-slot-hidden' : ''"
            aria-hidden="true"
          >
            <span class="chevron-slot-inner">
              <UIcon
                name="i-lucide-chevron-down"
                class="chevron-icon size-4 shrink-0"
                :class="isMegaOpen && !isDocked ? 'rotate-180' : ''"
              />
            </span>
          </span>
        </UButton>
        <!-- Categories panel: every category on the left, the picked one's
             subcategories on the right. Right after its button, so Tab goes
             into it; it is placed under the whole header (the sticky header
             is its positioned parent). -->
        <Transition name="mega-panel">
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
        </Transition>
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
         level at a time, sliding horizontally like a native drill-down. -->
    <USlideover
      v-model:open="isNavOpen"
      side="left"
      title="Meniu"
      :ui="{
        content:
          'max-w-none data-[state=open]:animate-[slide-in-from-left_280ms_var(--motion-ease-drawer)] data-[state=closed]:animate-[slide-out-to-left_260ms_var(--motion-ease-drawer)]',
        wrapper: 'min-w-0 flex-1 pr-12',
        title: 'text-lg',
        body: 'p-0 sm:p-0 overflow-hidden'
      }"
      @after:leave="onNavAfterLeave"
    >
      <template #title>
        <div class="grid w-full items-center">
          <span
            class="nav-title-item col-start-1 row-start-1"
            :class="level ? 'nav-title-out-left pointer-events-none' : ''"
            :aria-hidden="level ? 'true' : undefined"
          >
            Meniu
          </span>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-left"
            class="nav-title-item col-start-1 row-start-1 -ml-2 w-fit max-w-full justify-start text-base font-semibold"
            :class="level ? '' : 'nav-title-out-right pointer-events-none'"
            :tabindex="level ? 0 : -1"
            :aria-hidden="!level ? 'true' : undefined"
            @click="backLevel"
          >
            <span class="truncate">{{ shownLevel?.label }}</span>
          </UButton>
        </div>
      </template>
      <template #body>
        <div class="relative h-full overflow-hidden">
          <div
            class="nav-pane h-full overflow-y-auto"
            :class="level ? 'nav-pane-under' : ''"
            :inert="Boolean(level)"
            :aria-hidden="level ? 'true' : undefined"
          >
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
          </div>

          <div
            ref="submenuPane"
            class="nav-pane-sub absolute inset-0 overflow-y-auto bg-white"
            :class="level ? 'nav-pane-sub-open' : ''"
            :inert="!level"
            :aria-hidden="!level ? 'true' : undefined"
          >
            <ul v-if="shownLevel">
              <li class="border-b border-default">
                <UButton
                  :to="shownLevel.to"
                  color="primary"
                  variant="ghost"
                  class="h-12 w-full rounded-none px-4 text-base font-semibold"
                  @click="closeAll"
                >
                  Toate produsele
                </UButton>
              </li>
              <li v-for="sub in shownLevel.children" :key="sub.id" class="border-b border-default">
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
          </div>
        </div>
      </template>
    </USlideover>

    <CartSlideover />

    <FavoritesSlideover />
  </header>
  <Transition name="mega-backdrop">
    <div
      v-if="isMegaOpen"
      class="fixed inset-0 z-40 hidden bg-black/20 lg:block"
      aria-hidden="true"
      @click="closeMega"
    />
  </Transition>
</template>

<style scoped>
/* The count on the favorites and cart buttons: white on action orange (5.0:1). */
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
  background: var(--color-brand-600);
  padding: 0 0.25rem;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1;
  color: #fff;
}

/* "Toate categoriile" chevron: glides in smoothly from the left once the
   docked home categories rail scrolls past the sticky header. */
.chevron-slot {
  display: inline-grid;
  grid-template-columns: 1fr;
  margin-left: 0.25rem;
  transition:
    grid-template-columns 200ms var(--motion-ease-out),
    margin-left 200ms var(--motion-ease-out);
}
.chevron-slot-hidden {
  grid-template-columns: 0fr;
  margin-left: 0;
}
.chevron-slot-inner {
  display: flex;
  align-items: center;
  overflow: hidden;
}
.chevron-icon {
  opacity: 1;
  transform: translateX(0);
  transition:
    transform 200ms var(--motion-ease-out),
    rotate 200ms var(--motion-ease-out),
    opacity 180ms var(--motion-ease-out);
}
.chevron-slot-hidden .chevron-icon {
  opacity: 0;
  transform: translateX(-6px);
}

/* Mobile slideover drill-down: submenu pushes in from the right, exits back
   to the right symmetrically; interruptible CSS transitions. */
.nav-pane {
  transition:
    transform 260ms var(--motion-ease-drawer),
    opacity 260ms var(--motion-ease-drawer);
}
.nav-pane-under {
  transform: translateX(-24%);
  opacity: 0.4;
}
.nav-pane-sub {
  transform: translateX(100%);
  transition: transform 260ms var(--motion-ease-drawer);
}
.nav-pane-sub-open {
  transform: translateX(0);
}
.nav-title-item {
  transition:
    transform 220ms var(--motion-ease-drawer),
    opacity 180ms var(--motion-ease-out);
}
.nav-title-out-left {
  opacity: 0;
  transform: translateX(-8px);
}
.nav-title-out-right {
  opacity: 0;
  transform: translateX(10px);
}

/* Account popover and desktop mega-menu: anchored under their header trigger,
   strong ease-out both in and out, symmetric paths. */
.header-popover-enter-active,
.header-popover-leave-active {
  transform-origin: top right;
}
.header-popover-enter-active {
  transition:
    transform 160ms var(--motion-ease-out),
    opacity 160ms var(--motion-ease-out);
}
.header-popover-leave-active {
  transition:
    transform 120ms var(--motion-ease-out),
    opacity 120ms var(--motion-ease-out);
}
.header-popover-enter-from,
.header-popover-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}

.mega-panel-enter-active,
.mega-panel-leave-active {
  transform-origin: top center;
}
.mega-panel-enter-active {
  transition:
    transform 180ms var(--motion-ease-out),
    opacity 160ms var(--motion-ease-out);
}
.mega-panel-leave-active {
  transition:
    transform 130ms var(--motion-ease-out),
    opacity 120ms var(--motion-ease-out);
}
.mega-panel-enter-from,
.mega-panel-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.mega-backdrop-enter-active {
  transition: opacity 180ms var(--motion-ease-out);
}
.mega-backdrop-leave-active {
  transition: opacity 130ms var(--motion-ease-out);
}
.mega-backdrop-enter-from,
.mega-backdrop-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .header-popover-enter-from,
  .header-popover-leave-to,
  .mega-panel-enter-from,
  .mega-panel-leave-to {
    transform: none;
  }
  .chevron-slot {
    transition-duration: 0ms;
  }
  .chevron-icon {
    transform: none;
    transition:
      rotate 150ms var(--motion-ease-out),
      opacity 150ms var(--motion-ease-out);
  }
  .chevron-slot-hidden .chevron-icon {
    transform: none;
  }
  .nav-pane {
    transition: opacity 150ms var(--motion-ease-out);
  }
  .nav-pane-under {
    transform: none;
    opacity: 0;
  }
  .nav-pane-sub {
    transform: none;
    opacity: 0;
    pointer-events: none;
    transition: opacity 150ms var(--motion-ease-out);
  }
  .nav-pane-sub-open {
    opacity: 1;
    pointer-events: auto;
  }
  .nav-title-item {
    transition: opacity 150ms var(--motion-ease-out);
  }
  .nav-title-out-left,
  .nav-title-out-right {
    transform: none;
  }
}
</style>
