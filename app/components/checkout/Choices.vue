<script setup lang="ts">
// A group of CheckoutChoice options joined in one white box, split by thin
// lines (the owner's choice, December 2026, instead of separate cards with a
// black edge on the picked one).
const { sideBySide = 'never' } = defineProps<{
  // the group's name, read by screen readers even when it isn't shown
  legend: string
  showLegend?: boolean
  // two options next to each other: on every width, or only from tablets up
  sideBySide?: 'never' | 'always' | 'sm'
}>()

const layout = {
  never: 'divide-y',
  always: 'grid grid-cols-2 divide-x',
  sm: 'divide-y sm:grid sm:grid-cols-2 sm:divide-x sm:divide-y-0'
}
</script>

<template>
  <fieldset>
    <legend :class="showLegend ? 'mb-3 text-sm font-semibold text-highlighted' : 'sr-only'">
      {{ legend }}
    </legend>
    <div
      class="divide-default overflow-hidden rounded-sm border border-default bg-white"
      :class="layout[sideBySide]"
    >
      <slot />
    </div>
  </fieldset>
</template>
