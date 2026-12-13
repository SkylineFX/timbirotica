<script setup lang="ts">
// Choosing another saved address or company, or typing a new one. The radios
// move with the arrow keys, so the choice is confirmed with a button rather
// than on the first change.
export interface SavedPlace {
  id: number
  lines: string[]
  isDefault?: boolean
}

const { picked, places } = defineProps<{
  title: string
  places: SavedPlace[]
  picked: number
  addLabel: string
  useLabel: string
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ use: [id: number]; add: [] }>()

const choice = ref<string | number>(picked)
watch(open, (isOpen) => {
  if (isOpen) choice.value = picked || (places[0]?.id ?? 0)
})

function add() {
  emit('add')
  open.value = false
}
function use() {
  emit('use', Number(choice.value))
  open.value = false
}
</script>

<template>
  <UModal v-model:open="open" :title="title" :ui="{ content: 'sm:max-w-xl' }">
    <template #body>
      <fieldset class="space-y-3">
        <legend class="sr-only">{{ title }}</legend>
        <CheckoutChoice
          v-for="place in places"
          :key="place.id"
          v-model="choice"
          name="loc-salvat"
          :value="place.id"
          :title="place.isDefault ? `${place.lines[0]} (implicita)` : (place.lines[0] ?? '')"
          :note="place.lines.slice(1).join(', ')"
        />
      </fieldset>
    </template>
    <template #footer>
      <div class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-plus"
          class="h-11 justify-center"
          @click="add"
          >{{ addLabel }}</UButton
        >
        <UButton class="h-11 justify-center" @click="use">{{ useLabel }}</UButton>
      </div>
    </template>
  </UModal>
</template>
