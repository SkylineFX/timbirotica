<script setup lang="ts">
// The saved address or company the order uses, in a white box, with a
// "Schimba" whose label says what it changes.
defineProps<{ lines: string[]; label: string }>()
const emit = defineEmits<{ change: [] }>()
</script>

<template>
  <div
    class="flex items-start justify-between gap-3 rounded-sm border border-default bg-white p-4 text-sm"
  >
    <div class="min-w-0">
      <p class="font-semibold text-highlighted">{{ lines[0] }}</p>
      <p v-for="(line, i) in lines.slice(1)" :key="i" class="text-default">{{ line }}</p>
    </div>
    <button
      type="button"
      class="-my-3 -mr-1 min-h-11 shrink-0 px-1 text-primary underline underline-offset-2 hover:decoration-2"
      :aria-label="label"
      @click="emit('change')"
    >
      Schimba
    </button>
  </div>
</template>
