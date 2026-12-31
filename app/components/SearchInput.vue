<script setup lang="ts">
import { computed, nextTick, onBeforeMount, onMounted, onUnmounted, ref, watch } from 'vue'
import type { InternalApi } from 'nitropack/types'
import { productPage } from '~/utils/productPage'
import { formatAmount } from '~~/shared/utils/format'
import { isSearchLongEnough } from '~~/shared/utils/search'

// The header's search box, one for every screen width, with a list of matching
// products under it while the customer types.

// A product in the preview, as GET /api/products sends it.
type PreviewProduct = InternalApi['/api/products']['get']['products'][number]

const props = defineProps({
  modelValue: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'search'])

const query = computed({
  get: () => props.modelValue,
  set: (value: string) => emit('update:modelValue', value)
})
const trimmed = computed(() => query.value.trim())

// There is one search box on the page; text typed before the page loaded is read by this id.
const INPUT_ID = 'search-input'
const LISTBOX_ID = 'search-suggestions'
const optionId = (index: number) => `${LISTBOX_ID}-option-${index}`

// The list is open while the box or its list has the focus, the text is long
// enough, and the customer hasn't closed it (Escape, a search or a product)
// since they last typed. Nothing else opens or closes it.
const containerRef = ref<HTMLElement | null>(null)
const hasFocus = ref(false)
const dismissed = ref(false)
const isOpen = computed(
  () => hasFocus.value && !dismissed.value && isSearchLongEnough(trimmed.value)
)

// The preview shown: the products found for `shownQuery`, or a spinner while
// the one for the text in the box is on its way.
const products = ref<PreviewProduct[]>([])
const shownQuery = ref('')
const isLoading = ref(false)
const showsPanel = computed(
  () => isOpen.value && (isLoading.value || shownQuery.value === trimmed.value)
)
const showsListbox = computed(
  () => showsPanel.value && !isLoading.value && products.value.length > 0
)

// Keyboard highlight inside the suggestions list (-1 means the input itself).
// Only the arrow keys choose a suggestion, never the mouse: the list can open
// under a resting mouse, and Enter must still search for the typed text.
const activeIndex = ref(-1)
const activeOptionId = computed(() =>
  showsListbox.value && activeIndex.value >= 0 && products.value[activeIndex.value]
    ? optionId(activeIndex.value)
    : undefined
)

watch([products, showsPanel], () => {
  activeIndex.value = -1
})

function moveActive(step: number) {
  if (!showsPanel.value || isLoading.value || !products.value.length) return
  const count = products.value.length
  if (activeIndex.value === -1) {
    activeIndex.value = step > 0 ? 0 : count - 1
  } else {
    activeIndex.value = (activeIndex.value + step + count) % count
  }
  nextTick(() => {
    document.getElementById(optionId(activeIndex.value))?.scrollIntoView({ block: 'nearest' })
  })
}

// The last 50 previews.
const cache = new Map<string, PreviewProduct[]>()
let timer: ReturnType<typeof setTimeout> | undefined
let request: AbortController | undefined

/** Stops the preview waiting to be sent or on its way. */
function stopPreview() {
  clearTimeout(timer)
  request?.abort()
  request = undefined
  isLoading.value = false
}

async function loadPreview(q: string) {
  const controller = new AbortController()
  request = controller
  try {
    const answer = await $fetch('/api/products', {
      query: { q, limit: 5, facets: 0 },
      signal: controller.signal
    })
    products.value = answer.products
    cache.set(q, answer.products)
    if (cache.size > 50) cache.delete(cache.keys().next().value!)
  } catch (error) {
    // Stopped for newer text, a search or a closed list.
    if (controller.signal.aborted) return
    // A failed preview shows nothing, not "Nu s-au gasit produse.".
    console.error('Search preview error:', error)
    return
  } finally {
    if (request === controller) {
      request = undefined
      isLoading.value = false
    }
  }
  shownQuery.value = q
}

// A preview is fetched only for an open list, 300 ms after the last key. A
// closed list (a search, Escape, a click elsewhere) stops the one waiting.
const wantedQuery = computed(() => (isOpen.value ? trimmed.value : ''))
watch(wantedQuery, (q) => {
  stopPreview()
  if (!q) return
  const cached = cache.get(q)
  if (cached) {
    products.value = cached
    shownQuery.value = q
    return
  }
  isLoading.value = true
  timer = setTimeout(() => void loadPreview(q), 300)
})

function onEscape(event: KeyboardEvent) {
  if (showsPanel.value) event.stopPropagation()
  dismissed.value = true
}

function onFocusOut(event: FocusEvent) {
  hasFocus.value = containerRef.value?.contains(event.relatedTarget as Node | null) ?? false
}

function onType() {
  dismissed.value = false
  activeIndex.value = -1
}

// A product opens its page: the list closes, and the box lets go of the focus
// it kept for the click, so a phone's keyboard closes too.
function onProductClick() {
  dismissed.value = true
  activeIndex.value = -1
  document.getElementById(INPUT_ID)?.blur()
}

const performSearch = () => {
  dismissed.value = true
  activeIndex.value = -1
  emit('search')
}

async function onEnter() {
  const chosen =
    showsPanel.value && !isLoading.value && activeIndex.value >= 0
      ? products.value[activeIndex.value]
      : undefined
  if (chosen) {
    onProductClick()
    await navigateTo(productPage(chosen))
    return
  }
  performSearch()
}

// Text typed before the page finished loading: the box was already on the
// page, and Vue would replace its text with the value it starts with. Read it
// before Vue takes over the box, and keep it.
onBeforeMount(() => {
  // Only on the first page load: a box built later (leaving the account pages
  // rebuilds the header) would read the old box, still on the page.
  if (!useNuxtApp().isHydrating) return
  const input = document.getElementById(INPUT_ID)
  if (!(input instanceof HTMLInputElement)) return
  // Deleting counts too: an emptied box on a search page stays empty.
  if (input.value !== query.value) query.value = input.value
})

// A box that already has the focus when the page takes it over gets no focus
// event, so read it once the box is on the page.
onMounted(() => {
  hasFocus.value = containerRef.value?.contains(document.activeElement) ?? false
})

onUnmounted(stopPreview)
</script>

<template>
  <ClientOnly>
    <Teleport to="#search-backdrop">
      <Transition name="search-backdrop">
        <!-- A tap on it closes the list (iOS doesn't take the focus out of the box
             for it). On the click, not the press, so it stays under the finger
             until the tap ends and nothing under it gets the tap. -->
        <div
          v-if="showsPanel"
          class="fixed inset-0 z-40 bg-black/20"
          aria-hidden="true"
          @click="dismissed = true"
        />
      </Transition>
    </Teleport>
  </ClientOnly>

  <div
    ref="containerRef"
    class="relative z-60 w-full"
    @focusin="hasFocus = true"
    @focusout="onFocusOut"
    @keydown.escape="onEscape"
  >
    <UInput
      :id="INPUT_ID"
      v-model="query"
      size="md"
      variant="outline"
      placeholder="Cauta produse..."
      class="w-full"
      color="primary"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="showsListbox"
      :aria-controls="showsListbox ? LISTBOX_ID : undefined"
      :aria-activedescendant="activeOptionId"
      :ui="{ base: 'h-11 pe-11 text-sm', trailing: 'pe-0' }"
      @update:model-value="onType"
      @keydown.down.prevent="moveActive(1)"
      @keydown.up.prevent="moveActive(-1)"
      @keydown.enter.prevent="onEnter"
    >
      <template #trailing>
        <UButton
          color="neutral"
          variant="link"
          icon="i-lucide-search"
          size="md"
          class="size-11 justify-center p-0"
          aria-label="Cauta"
          @click="performSearch"
        />
      </template>
    </UInput>

    <Transition name="search-panel">
      <!-- mousedown.prevent: a click on a product keeps the focus in the box, so
           the list doesn't close before the click lands (Safari doesn't focus links). -->
      <div
        v-if="showsPanel"
        class="absolute top-full right-0 left-0 mt-[13px] flex max-h-[calc(100dvh-8rem)] flex-col overflow-hidden rounded-t-none rounded-b-sm border border-t-0 border-default bg-white shadow-sm lg:mt-[14px]"
        @mousedown.prevent
      >
        <div v-if="isLoading" class="flex items-center justify-center p-8">
          <UIcon
            name="i-lucide-loader-2"
            class="size-6 animate-spin text-primary"
            aria-hidden="true"
          />
        </div>

        <ul
          v-else-if="products.length > 0"
          :id="LISTBOX_ID"
          role="listbox"
          aria-label="Sugestii produse"
          class="flex min-h-0 flex-1 flex-col divide-y divide-default overflow-y-auto"
        >
          <li v-for="(product, index) in products" :key="product.id" role="none">
            <NuxtLink
              :id="optionId(index)"
              :to="productPage(product)"
              role="option"
              :aria-selected="activeIndex === index"
              class="flex items-center gap-3 p-3 transition-colors"
              :class="activeIndex === index ? 'bg-elevated' : 'hover:bg-elevated'"
              @click="onProductClick"
            >
              <div
                class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-default bg-white p-1"
              >
                <ProductImage
                  :src="product.images?.[0]"
                  alt=""
                  loading="lazy"
                  icon-class="size-5 text-muted"
                  class="max-h-full max-w-full object-contain"
                />
              </div>

              <div class="min-w-0 flex-1">
                <p class="truncate text-sm leading-tight font-medium text-highlighted">
                  {{ product.name }}
                </p>
                <p class="mt-1 flex items-center gap-1.5 text-xs text-default">
                  <span
                    class="size-2 shrink-0 rounded-full"
                    :class="product.stock > 0 ? 'bg-green-600' : 'bg-red-600'"
                    aria-hidden="true"
                  />
                  {{ product.stock > 0 ? 'Disponibil' : 'Indisponibil' }}
                </p>
              </div>

              <p class="shrink-0 text-sm font-bold text-highlighted tabular-nums">
                {{ formatAmount(product.price) }}&nbsp;lei
              </p>
            </NuxtLink>
          </li>
        </ul>

        <button
          v-if="!isLoading && products.length > 0"
          type="button"
          class="flex min-h-11 w-full shrink-0 cursor-pointer items-center justify-between border-t border-default bg-white px-3 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-elevated hover:text-brand-700 focus-visible:-outline-offset-2"
          @click="performSearch"
        >
          <span>Vezi toate rezultatele</span>
          <UIcon name="i-lucide-arrow-right" class="size-4 shrink-0" aria-hidden="true" />
        </button>

        <div
          v-else-if="!isLoading && products.length === 0"
          class="p-6 text-center text-sm text-muted"
        >
          Nu s-au gasit produse.
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.search-backdrop-enter-active {
  transition: opacity 160ms var(--motion-ease-out);
}
.search-backdrop-leave-active {
  transition: opacity 120ms var(--motion-ease-out);
}
.search-backdrop-enter-from,
.search-backdrop-leave-to {
  opacity: 0;
}

.search-panel-enter-active,
.search-panel-leave-active {
  transform-origin: top center;
}
.search-panel-enter-active {
  transition:
    transform 160ms var(--motion-ease-out),
    opacity 160ms var(--motion-ease-out);
}
.search-panel-leave-active {
  transition:
    transform 120ms var(--motion-ease-out),
    opacity 120ms var(--motion-ease-out);
}
.search-panel-enter-from,
.search-panel-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .search-panel-enter-from,
  .search-panel-leave-to {
    transform: none;
  }
}
</style>
