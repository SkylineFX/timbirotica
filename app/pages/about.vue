<script setup lang="ts">
useSeoMeta({
  title: 'Despre noi',
  description: 'Informatii despre compania noastra, date de contact si obiect de activitate.',
  ogTitle: 'Despre noi · Timbirotica',
  ogDescription: 'Informatii despre compania noastra, date de contact si obiect de activitate.'
})
</script>

<template>
  <UContainer class="max-w-5xl py-8 lg:py-12">
    <header class="mb-8 border-b border-default pb-6">
      <h1 class="text-3xl font-bold text-highlighted lg:text-4xl">Despre noi</h1>
      <p class="mt-2 max-w-[65ch] text-base text-pretty text-muted">
        Magazin online de birotica si papetarie din Bucuresti, ce ofera peste 10.000 de produse de
        calitate la preturi competitive, livrare in toata tara si ridicare personala.
      </p>
    </header>

    <div class="divide-y divide-default">
      <section
        aria-labelledby="about-company-title"
        class="grid gap-6 pb-8 lg:grid-cols-[16rem_minmax(0,1fr)]"
      >
        <h2 id="about-company-title" class="text-base font-semibold text-highlighted">
          Cine suntem
        </h2>
        <div class="max-w-[65ch] space-y-4 text-base text-pretty text-default">
          <p>
            <strong class="font-semibold text-highlighted">Timbirotica</strong> este numele
            comercial al serviciului de comert electronic oferit de
            <strong class="font-semibold text-highlighted">Eurotimalex SRL</strong>, cu sediul
            social in Strada Drumul Taberei Nr. 92, Bloc C7, Sc. F, Et. 4, Ap. 216, Sector 6,
            Bucuresti, Romania.
          </p>
          <p>
            Oferim clientilor din Romania produse de birotica si papetarie de inalta calitate la
            preturi competitive, sustinute de consultanta specializata si grija fata de client.
          </p>

          <dl class="grid gap-4 border-t border-default pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt class="text-xs text-muted">CUI</dt>
              <dd class="mt-0.5 font-mono font-semibold text-highlighted">RO18034200</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Registrul Comertului</dt>
              <dd class="mt-0.5 font-mono font-semibold text-highlighted">J2005017160400</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Obiect de activitate (CAEN)</dt>
              <dd class="mt-0.5 font-mono font-semibold text-highlighted">4791</dd>
            </div>
          </dl>
          <p class="text-xs text-muted">
            CAEN 4791 — Comert cu amanuntul prin intermediul caselor de comenzi sau prin Internet.
          </p>
        </div>
      </section>

      <section
        id="locatie"
        aria-labelledby="about-location-title"
        class="grid scroll-mt-36 gap-6 py-8 lg:grid-cols-[16rem_minmax(0,1fr)]"
      >
        <div class="space-y-3 text-sm">
          <div>
            <h2 id="about-location-title" class="text-base font-semibold text-highlighted">
              Ridicare personala
            </h2>
            <p class="mt-1 text-pretty text-muted">
              Comenzile pot fi ridicate de la sediul nostru:
            </p>
          </div>
          <div>
            <p class="font-semibold text-highlighted">Eurotimalex SRL</p>
            <p class="mt-1 leading-relaxed text-default">
              Strada Drumul Taberei Nr. 92<br />
              Bloc C7, Sc. F, Et. 4, Ap. 216<br />
              Sector 6, 061406<br />
              Bucuresti, Romania
            </p>
            <p class="mt-2 text-xs text-muted">Luni - Vineri, 09:00 - 18:00</p>
          </div>
        </div>

        <div class="h-64 w-full overflow-hidden rounded-sm border border-default bg-white sm:h-80">
          <iframe
            title="Harta sediu Eurotimalex SRL, Strada Drumul Taberei Nr. 92, Sector 6, Bucuresti"
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2849.7160194869502!2d26.016399476685354!3d44.41847277107616!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x40b200464542ac57%3A0x35703c7ee2e04b3a!2sDrumul%20Taberei%2092%2C%20061406%20Bucure%C8%99ti!5e0!3m2!1sen!2sro!4v1776374742718!5m2!1sen!2sro"
            class="h-full w-full border-0"
            allowfullscreen
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
          />
        </div>
      </section>

      <section
        aria-labelledby="about-contact-title"
        class="flex flex-col items-start justify-between gap-4 pt-8 sm:flex-row sm:items-center"
      >
        <div>
          <h2 id="about-contact-title" class="text-base font-semibold text-highlighted">
            Ai o intrebare?
          </h2>
          <p class="mt-1 text-sm text-pretty text-muted">
            <span>Suna la </span>
            <a href="tel:0751022882" class="font-medium text-highlighted hover:text-primary"
              >0751 022 882</a
            >
            <span> (Luni - Vineri, 09:00 - 18:00), scrie la </span>
            <a
              href="mailto:eurotimalex@yahoo.com"
              class="font-medium text-highlighted hover:text-primary"
              >eurotimalex@yahoo.com</a
            >
            <span> sau foloseste formularul de contact.</span>
          </p>
        </div>
        <UButton
          :to="{ name: 'contact' }"
          color="neutral"
          variant="outline"
          class="min-h-11 w-full justify-center bg-white sm:w-auto"
        >
          Formular de contact
        </UButton>
      </section>
    </div>
  </UContainer>
</template>
