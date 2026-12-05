<script setup lang="ts">
// A product photo, or a grey box with an image icon when the product has no
// photo or its photo fails to load (a missing file, a CDN error), in place of
// the browser's broken image with the product's name next to it. Attributes
// such as class and loading go to the photo or to the box, so both fill the
// same space. NuxtImg also reports a photo that failed before the page's
// JavaScript ran.
const props = defineProps<{
  src?: string | null
  /** Empty for a photo next to the product's name: then the box is hidden from screen readers too. */
  alt?: string
  /** Size and colour of the icon in the box. */
  iconClass?: string
}>()
const emit = defineEmits<{ load: []; error: [] }>()

const failed = ref(false)
watch(
  () => props.src,
  () => {
    failed.value = false
  }
)

function onError() {
  failed.value = true
  emit('error')
}
</script>

<template>
  <NuxtImg v-if="src && !failed" :src="src" :alt="alt" @load="emit('load')" @error="onError" />
  <div
    v-else
    :role="alt ? 'img' : undefined"
    :aria-label="alt || undefined"
    :aria-hidden="alt ? undefined : 'true'"
    class="flex items-center justify-center bg-gray-50"
  >
    <UIcon name="i-lucide-image" :class="iconClass ?? 'h-6 w-6 text-gray-300'" />
  </div>
</template>
