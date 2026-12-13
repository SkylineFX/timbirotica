<script setup lang="ts">
// A radio card: a white box, the picked one with a thin ink edge (the owner
// kept it after trying a light tint and a 2 px edge) and an orange dot. It is a
// native radio, so the arrow keys and screen readers work.
const { value } = defineProps<{
  name: string
  value: string | number
  title: string
  note?: string
  price?: string
}>()
const model = defineModel<string | number>({ required: true })
const checked = computed(() => model.value === value)
</script>

<template>
  <label
    class="flex w-full cursor-pointer items-start gap-3 rounded-sm border bg-white p-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-inverted"
    :class="checked ? 'border-inverted' : 'border-default hover:border-accented'"
  >
    <input v-model="model" type="radio" :name="name" :value="value" class="sr-only" />
    <span
      class="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2"
      :class="checked ? 'border-primary' : 'border-accented'"
      aria-hidden="true"
    >
      <span v-if="checked" class="size-2.5 rounded-full bg-primary" />
    </span>
    <span class="min-w-0 flex-1">
      <span class="flex flex-wrap items-baseline justify-between gap-x-3">
        <span class="font-semibold text-highlighted">{{ title }}</span>
        <span v-if="price" class="font-semibold text-highlighted tabular-nums">{{ price }}</span>
      </span>
      <span v-if="note" class="mt-1 block text-sm text-muted">{{ note }}</span>
    </span>
  </label>
</template>
