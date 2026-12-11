<template>
  <!-- The card's shape while products load (app/components/product/Card.vue). -->
  <div class="flex h-full flex-col rounded-sm border border-default bg-white" aria-hidden="true">
    <USkeleton class="aspect-square rounded-b-none" />
    <div class="flex flex-1 flex-col gap-2 p-3">
      <USkeleton class="h-3 w-16" />
      <USkeleton class="h-4 w-full" />
      <USkeleton class="h-4 w-3/4" />
      <USkeleton class="h-3 w-28" />
      <USkeleton class="h-3 w-20" />
      <div class="mt-auto flex items-end justify-between pt-1">
        <USkeleton class="h-6 w-20" />
        <USkeleton class="size-11" />
      </div>
    </div>
  </div>
</template>
