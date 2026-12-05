<script setup lang="ts">
import type { FooterColumn } from '@nuxt/ui'

const columns: FooterColumn[] = [
  {
    label: 'Date comerciale',
    children: [
      {
        label: 'Eurotimalex SRL',
        to: 'https://timbirotica.ro',
        target: '_blank'
      },
      {
        label: 'RO18034200'
      },
      {
        label: 'J2005017160400'
      },
      {
        label: 'Strada Drumul Taberei Nr. 92'
      },
      {
        label: 'Sector 6, Bucuresti'
      }
    ]
  },
  {
    label: 'Informatii utile',
    children: [
      {
        label: 'Termeni si conditii',
        to: { name: 'terms-and-conditions' },
        exactHash: true
      },
      {
        label: 'Politica de confidentialitate',
        to: { name: 'privacy-policy' }
      },
      {
        label: 'Livrare si retur',
        to: { name: 'terms-and-conditions', hash: '#livrare' },
        exactHash: true
      },
      {
        label: 'Despre noi',
        to: { name: 'about' }
      },
      {
        label: 'ANPC',
        to: 'https://anpc.ro/',
        target: '_blank'
      }
    ]
  }
]
</script>

<template>
  <div class="border-t border-gray-200 bg-white dark:border-gray-800">
    <UContainer>
      <UFooterColumns :columns="columns" class="py-8" :ui="{ list: 'mt-4 space-y-2' }">
        <template #right>
          <div class="flex flex-col gap-5">
            <div class="flex flex-col">
              <NuxtLink class="text-sm font-semibold underline" :to="{ name: 'contact' }"
                >Contact</NuxtLink
              >
              <div class="mt-4 flex flex-col space-y-2">
                <span class="text-sm text-muted"
                  >Telefon:
                  <a href="tel:0751022882" class="text-sm transition-colors hover:text-primary"
                    >0751 022 882</a
                  >
                </span>
                <span class="text-sm text-muted"
                  >Email:
                  <a
                    href="mailto:eurotimalex@yahoo.com"
                    class="text-sm transition-colors hover:text-primary"
                    >eurotimalex@yahoo.com</a
                  >
                </span>
              </div>
            </div>

            <div class="flex flex-col gap-4">
              <!-- <a href="https://netopia-payments.com/" target="_blank">
                <div class="flex gap-2">
                    <img src="https://cdn.timbirotica.ro/uploads/footer/np-black-0.svg" alt="Netopia Payments" class="h-8" />
                </div>
              </a> -->
              <a href="https://reclamatiisal.anpc.ro/" target="_blank">
                <div class="flex gap-2">
                  <img
                    src="https://cdn.timbirotica.ro/uploads/footer/sal.webp"
                    alt="SAL"
                    loading="lazy"
                    class="h-8"
                  />
                  <img
                    src="https://cdn.timbirotica.ro/uploads/footer/sol.webp"
                    alt="SOL"
                    loading="lazy"
                    class="h-8"
                  />
                </div>
              </a>
            </div>
          </div>
        </template>
      </UFooterColumns>
    </UContainer>
  </div>
</template>
