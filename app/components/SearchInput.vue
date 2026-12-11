<script setup lang="ts">
import { computed, onBeforeMount, onMounted, onUnmounted, ref, watch } from 'vue'
import type { InternalApi } from 'nitropack/types'
import { productPage } from '~/utils/productPage'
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

function onFocusOut(event: FocusEvent) {
  hasFocus.value = containerRef.value?.contains(event.relatedTarget as Node | null) ?? false
}

function onType() {
  dismissed.value = false
}

// A product opens its page: the list closes, and the box lets go of the focus
// it kept for the click, so a phone's keyboard closes too.
function onProductClick() {
  dismissed.value = true
  document.getElementById(INPUT_ID)?.blur()
}

const performSearch = () => {
  dismissed.value = true
  emit('search')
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
      <Transition
        enter-active-class="transition-opacity duration-150 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition-opacity duration-100 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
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
    @keydown.escape="dismissed = true"
  >
    <UInput
      :id="INPUT_ID"
      v-model="query"
      size="md"
      variant="outline"
      placeholder="Cauta produse..."
      class="w-full"
      color="primary"
      :ui="{ base: 'h-11 text-sm' }"
      @update:model-value="onType"
      @keyup.enter="performSearch"
    >
      <template #trailing>
        <UButton
          color="neutral"
          variant="link"
          icon="i-lucide-search"
          size="md"
          class="p-0"
          aria-label="Cauta"
          @click="performSearch"
        />
      </template>
    </UInput>

    <Transition
      enter-active-class="transition duration-100 ease-out"
      enter-from-class="transform scale-95 opacity-0"
      enter-to-class="transform scale-100 opacity-100"
      leave-active-class="transition duration-75 ease-in"
      leave-from-class="transform scale-100 opacity-100"
      leave-to-class="transform scale-95 opacity-0"
    >
      <!-- mousedown.prevent: a click on a product keeps the focus in the box, so
           the list doesn't close before the click lands (Safari doesn't focus links). -->
      <div
        v-if="showsPanel"
        class="absolute top-full right-0 left-0 mt-3 flex max-h-[calc(100dvh-8rem)] flex-col overflow-hidden rounded-md rounded-t-none border border-gray-200 bg-white shadow-sm sm:mt-4 dark:border-gray-800 dark:bg-gray-900"
        @mousedown.prevent
      >
        <div v-if="isLoading" class="flex items-center justify-center p-8">
          <UIcon name="i-lucide-loader-2" class="h-6 w-6 animate-spin text-primary" />
        </div>

        <div v-else-if="products.length > 0" class="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <NuxtLink
            v-for="product in products"
            :key="product.id"
            :to="productPage(product)"
            class="flex items-center gap-3 border-b border-gray-100 p-3 transition-colors last:border-0 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800"
            @click="onProductClick"
          >
            <div
              class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-gray-100 dark:bg-gray-800"
            >
              <ProductImage
                :src="product.images?.[0]"
                alt=""
                loading="lazy"
                icon-class="h-6 w-6 text-gray-400"
                class="h-full w-full object-cover"
              />
            </div>

            <div class="min-w-0 flex-1">
              <p
                class="line-clamp-2 text-sm leading-tight font-medium wrap-break-word text-gray-900 dark:text-white"
              >
                {{ product.name }}
              </p>
              <p class="mt-1 text-xs font-semibold text-primary">
                {{ product.price.toFixed(2) }} RON
              </p>
            </div>
          </NuxtLink>
        </div>

        <div
          v-if="!isLoading && products.length > 0"
          class="shrink-0 border-t border-gray-200 bg-gray-50 p-2 dark:border-gray-800 dark:bg-gray-900/50"
        >
          <UButton
            variant="ghost"
            color="primary"
            block
            class="rounded-sm"
            trailing-icon="i-lucide-arrow-right"
            @click="performSearch"
          >
            Vezi toate rezultatele
          </UButton>
        </div>

        <div
          v-else-if="!isLoading && products.length === 0"
          class="p-6 text-center text-sm text-gray-500"
        >
          Nu s-au gasit produse.
        </div>
      </div>
    </Transition>
  </div>
</template>
