<script setup lang="ts">
// The product page's photos: one large photo on white, with arrows on
// computers and dots on phones (where it swipes), and thumbnails below it
// from lg up. The first photo loads at once, as it is the page's largest image.
// The corner slot puts a button over the photo's top right corner.
const props = defineProps<{ images: string[]; name: string }>()

const carousel = useTemplateRef('carousel')
const active = ref(0)
const many = computed(() => props.images.length > 1)

// A function, not an inline handler with two statements: without
// semicolons (the repo's Prettier style) Vue can't parse those.
const show = (index: number) => {
  carousel.value?.emblaApi?.scrollTo(index)
  active.value = index
}
</script>

<template>
  <div>
    <div class="relative rounded-sm border border-default bg-white p-4 sm:p-6">
      <UCarousel
        v-if="images.length"
        ref="carousel"
        v-slot="{ item, index }"
        :items="images"
        :arrows="many"
        :dots="many"
        :prev="{ color: 'neutral', variant: 'outline', class: 'size-11 justify-center bg-white' }"
        :next="{ color: 'neutral', variant: 'outline', class: 'size-11 justify-center bg-white' }"
        :ui="{
          arrows: 'hidden lg:block',
          prev: 'start-0 sm:start-0',
          next: 'end-0 sm:end-0',
          dots: 'relative inset-auto bottom-auto mt-4 lg:hidden',
          dot: 'data-[state=active]:bg-highlighted'
        }"
        @select="active = $event"
      >
        <ProductImage
          :src="item"
          :alt="index === 0 ? name : `${name}, fotografia ${index + 1}`"
          :loading="index === 0 ? 'eager' : 'lazy'"
          :fetchpriority="index === 0 ? 'high' : undefined"
          icon-class="h-16 w-16 text-dimmed"
          class="pointer-events-none mx-auto block aspect-square w-full max-w-[34rem] object-contain select-none"
          draggable="false"
        />
      </UCarousel>
      <ProductImage
        v-else
        icon-class="h-16 w-16 text-dimmed"
        class="mx-auto aspect-square w-full max-w-[34rem]"
        alt="Produsul nu are fotografii"
      />
      <!-- A button over the photo's top right corner (the favourites heart) -->
      <div class="absolute top-2 right-2 z-10">
        <slot name="corner" />
      </div>
    </div>

    <div v-if="many" class="mt-3 hidden flex-wrap gap-2 lg:flex">
      <button
        v-for="(src, index) in images"
        :key="src"
        type="button"
        class="size-16 shrink-0 rounded-sm border bg-white p-1 transition-colors"
        :class="
          active === index
            ? 'border-brand-500 outline -outline-offset-2 outline-brand-500'
            : 'border-default hover:border-accented'
        "
        :aria-label="`Fotografia ${index + 1} din ${images.length}`"
        :aria-current="active === index ? 'true' : undefined"
        @click="show(index)"
      >
        <!-- Lazy: the thumbnails are hidden on phones, which would otherwise
             download every photo at once. -->
        <ProductImage :src="src" alt="" loading="lazy" class="h-full w-full object-contain" />
      </button>
    </div>
  </div>
</template>
