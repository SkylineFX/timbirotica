<script setup lang="ts">
useSeoMeta({
  title: 'Termeni si conditii',
  description: 'Termenii si conditiile de utilizare a magazinului online.',
  ogTitle: 'Termeni si conditii · Timbirotica',
  ogDescription: 'Termenii si conditiile de utilizare a magazinului online.'
})

const sections = [
  { id: 'despre', label: 'I. Despre noi' },
  { id: 'date', label: 'II. Datele dvs. cu caracter personal' },
  { id: 'cont', label: 'III. Inregistrarea ca utilizator' },
  { id: 'reguli', label: 'IV. Reguli privind utilizarea site-ului' },
  { id: 'cumparare', label: 'V. Procedura de cumparare' },
  { id: 'disponibilitate', label: 'VI. Disponibilitatea produselor' },
  { id: 'plata', label: 'VII. Preturile si plata' },
  { id: 'livrare', label: 'VIII. Livrare' },
  { id: 'retur', label: 'IX. Retur' },
  { id: 'modificari', label: 'X. Modificari' }
]
</script>

<template>
  <UContainer class="max-w-5xl py-8 lg:py-12">
    <header class="mb-8 border-b border-default pb-6">
      <h1 class="text-3xl font-bold text-highlighted lg:text-4xl">
        Termeni si conditii de utilizare
      </h1>
      <p class="mt-2 text-sm text-muted">Ultima actualizare: Aprilie 2026</p>
    </header>

    <div class="grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      <nav aria-label="Cuprins" class="lg:sticky lg:top-32">
        <p class="text-xs font-semibold tracking-wide text-muted uppercase">Cuprins</p>
        <ol class="mt-3 space-y-1 border-l border-default pl-3 text-sm">
          <li v-for="item in sections" :key="item.id">
            <a
              :href="`#${item.id}`"
              class="inline-flex min-h-11 items-center text-muted transition-colors hover:text-highlighted lg:min-h-0 lg:py-1"
            >
              {{ item.label }}
            </a>
          </li>
        </ol>
      </nav>

      <article
        class="max-w-[65ch] divide-y divide-default text-base leading-relaxed text-pretty text-default"
      >
        <section id="despre" class="scroll-mt-36 space-y-4 pb-8">
          <h2 class="text-xl font-semibold text-highlighted">I. Despre noi</h2>
          <p>
            <strong class="font-semibold text-highlighted">Timbirotica</strong> este numele
            comercial al serviciului de comert electronic oferit de
            <strong class="font-semibold text-highlighted">Eurotimalex SRL</strong>, denumit in
            continuare &quot;Vanzator&quot;, cu sediul in
            <strong class="font-semibold text-highlighted"
              >Strada Drumul Taberei Nr. 92, Bloc C7, Sc. F, Et. 4, Ap. 216, Sector 6,
              Bucuresti</strong
            >, inmatriculata in Registrul Comertului sub nr.
            <strong class="font-mono font-semibold text-highlighted">J2005017160400</strong>, avand
            cod unic de inregistrare
            <strong class="font-mono font-semibold text-highlighted">RO18034200</strong>.
          </p>

          <p>
            Folosirea acestui site de catre orice persoana (atat fizica cat si juridica) in scopul
            de a se informa sau de a achizitiona produsele, denumit in continuare
            &quot;Utilizator&quot; / &quot;Cumparator&quot;, reprezinta acordul acestuia fara
            limitari sau rezerve a prezentilor Termeni si Conditii.
          </p>

          <div>
            <p>Trimiterea unei comenzi se poate face prin una dintre urmatoarele metode:</p>
            <ul class="mt-2 list-disc space-y-1.5 pl-5">
              <li>direct de pe site-ul Vanzatorului</li>
              <li>
                <strong class="font-semibold text-highlighted">Prin e-mail la: </strong>
                <a class="text-primary hover:underline" href="mailto:eurotimalex@yahoo.com"
                  >eurotimalex@yahoo.com</a
                >
              </li>
              <li>
                <strong class="font-semibold text-highlighted">Prin telefon la: </strong>
                <a class="text-primary hover:underline" href="tel:0751022882">0751 022 882</a>.
              </li>
            </ul>
          </div>

          <p>
            Vanzatorul va informa Cumparatorul preluarea comenzii, respectiv confirmarea comenzii.
            Daca Vanzatorul confirma explicit o comanda, acest lucru va implica o acceptare completa
            a termenilor comenzii. Acceptarea comenzii de catre Vanzator se considera finalizata
            atunci cand exista o confirmare (e-mail, telefonic sau SMS) din partea Vanzatorului
            catre Cumparator, fara a necesita o confirmare de primire din partea acestuia din urma.
            Comanda se considera valida numai dupa confirmarea de catre Vanzator a disponibilitatii
            stocului, a pretului precum si a caracteristicilor produselor respectiv a serviciilor
            solicitate de Cumparator.
          </p>
        </section>

        <section id="date" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">
            II. Datele dvs. cu caracter personal
          </h2>
          <p>
            <span>
              Site-ul prelucreaza date cu caracter personal furnizate de dumneavoastra in
              conformitate cu Regulamentul UE 2016/679 (GDPR) si cu legislatia romana aplicabila.
              Pentru detalii privind categoriile de date colectate, scopurile prelucrarii,
              destinatarii, durata de pastrare si drepturile dumneavoastra, va rugam sa consultati
            </span>
            <NuxtLink :to="{ name: 'privacy-policy' }" class="text-primary hover:underline"
              >Politica de Confidentialitate</NuxtLink
            ><span>.</span>
          </p>
          <p>
            Prin navigarea pe site, crearea unui cont sau plasarea unei comenzi, declarati ca ati
            citit si sunteti de acord cu Politica de Confidentialitate.
          </p>
        </section>

        <section id="cont" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">III. Inregistrarea ca utilizator</h2>
          <p>
            Site-ul poate fi accesat in mod gratuit, iar simpla navigare in paginile acestuia nu
            este conditionata de inregistrarea ca utilizator (crearea unui cont pe site). Pentru a
            beneficia insa de anumite servicii (precum achizitionarea produselor, verificarea
            situatiei comenzilor proprii), va trebui sa va creati un cont de utilizator.
          </p>
          <p>
            <span>
              Inregistrarea ca utilizator presupune acceptarea prealabila de catre dvs. a Termenilor
              si Conditiilor de utilizare si a
            </span>
            <NuxtLink class="text-primary hover:underline" :to="{ name: 'privacy-policy' }"
              >Politicii de Confidentialitate</NuxtLink
            ><span>.</span>
          </p>
        </section>

        <section id="reguli" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">
            IV. Reguli privind utilizarea site-ului
          </h2>
          <p>
            Prin accesarea, vizitarea, plasarea unei comenzi sau desfasurarea oricarei alte
            activitati pe site, va obligati sa respectati urmatoarele reguli:
          </p>
          <ol class="list-decimal space-y-1.5 pl-5">
            <li>
              Veti folosi acest site exclusiv pentru efectuarea de comenzi legitime sau pentru
              informare.
            </li>
            <li>Veti furniza informatii reale, exacte, complete si actualizate.</li>
            <li>
              Nu veti desfasura nicio actiune care ar putea aduce prejudicii site-ului, inclusiv
              tentative de acces neautorizat, supraincarcare a serverelor sau exploatarea unor
              vulnerabilitati.
            </li>
          </ol>
          <p>
            Ne rezervam dreptul de a bloca accesul oricarui utilizator care incalca regulile de mai
            sus, de a anula comenzile si de a sesiza autoritatile competente in cazul unor abuzuri.
          </p>
        </section>

        <section id="cumparare" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">V. Procedura de cumparare</h2>
          <p>
            Pentru a cumpara si intra in posesia produselor oferite spre vanzare este necesara
            parcurgerea urmatoarelor etape:
          </p>
          <ul class="list-disc space-y-1.5 pl-5">
            <li>Identificarea si alegerea produselor, finalizand adaugarea lor in Cos.</li>
            <li>
              Efectuarea platii produselor (transfer bancar pe baza facturii proforme sau numerar la
              livrare).
            </li>
            <li>Livrarea produselor comandate.</li>
          </ul>
          <p>
            Prin lansarea unei comenzi pe site, Cumparatorul este de acord cu forma de comunicare
            (e-mail, telefon) prin care Vanzatorul isi deruleaza operatiunile pe site si isi exprima
            acordul privind incheierea contractului.
          </p>
          <p>
            <span>
              Comanda poate fi anulata oricand de catre Cumparator inainte de confirmarea acesteia
              de catre Vanzator din sectiunea
            </span>
            <NuxtLink :to="{ name: 'user-orders' }" class="text-primary hover:underline"
              >Comenzi</NuxtLink
            ><span>
              . In cazul in care comanda a fost confirmata, Cumparatorul poate solicita anularea
              comenzii prin formularul de
            </span>
            <NuxtLink :to="{ name: 'contact' }" class="text-primary hover:underline"
              >Contact</NuxtLink
            ><span>, e-mail sau telefonic.</span>
          </p>
        </section>

        <section id="disponibilitate" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">VI. Disponibilitatea produselor</h2>
          <p>
            Desi incercam sa mentinem informatiile despre disponibilitate actualizate in timp real,
            nu putem garanta ca un produs care s-a regasit la un moment dat pe site va fi disponibil
            in orice moment pentru achizitie.
          </p>
          <p>
            <strong class="font-semibold text-highlighted"
              >Indisponibilitate ulterioara plasarii comenzii. </strong
            >In cazul in care un produs din comanda dumneavoastra devine indisponibil dupa plasarea
            comenzii, va vom informa in cel mai scurt timp si va vom propune una dintre urmatoarele
            optiuni:
          </p>
          <ul class="list-disc space-y-1.5 pl-5">
            <li>inlocuirea produsului cu unul similar, la valoare egala sau apropiata;</li>
            <li>
              mentinerea comenzii pentru produsele disponibile si anularea celor indisponibile;
            </li>
            <li>anularea integrala a comenzii.</li>
          </ul>
          <p>
            In cazul in care ati achitat in avans produse care s-au dovedit indisponibile, vom
            proceda la rambursarea integrala a sumelor de bani aferente, in cel mai scurt timp
            posibil.
          </p>
        </section>

        <section id="plata" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">VII. Preturile si plata</h2>
          <p>
            Cu exceptia cazurilor in care este specificat altfel, preturile produselor afisate
            reprezinta preturile finale de cumparare si
            <strong class="font-semibold text-highlighted">includ TVA</strong>.
          </p>
          <p>
            Daca adresa de livrare difera de adresa de facturare, aveti posibilitatea de a le
            distinge direct in sectiunea de Checkout (Finalizare comanda). Informatiile transmise
            trebuie sa fie integral corecte, altfel comanda poate fi intarziata.
          </p>

          <p class="font-semibold text-highlighted">Optiunile de plata acceptate sunt:</p>
          <ol class="list-decimal space-y-2 pl-5">
            <li>
              <strong class="font-semibold text-highlighted">Plata ramburs:</strong> in numerar
              (maxim 5000 RON), pentru livrare la adresa, catre curier sau la ridicarea comenzii din
              sediul nostru.
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Transfer bancar:</strong> In acest caz,
              se va emite o factura proforma care se va transmite la adresa de e-mail comunicata de
              catre client, iar dupa efectuarea platii comanda va fi pregatita pentru livrare.
            </li>
          </ol>
        </section>

        <section id="livrare" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">VIII. Livrare</h2>

          <div class="space-y-2">
            <p>Livrarea comenzilor se poate face in urmatoarele moduri:</p>
            <ol class="list-decimal space-y-2 pl-5">
              <li>
                <strong class="font-semibold text-highlighted">Ridicare de la </strong>
                <NuxtLink
                  :to="{ name: 'about', hash: '#locatie' }"
                  class="font-semibold text-primary hover:underline"
                  >sediul nostru:</NuxtLink
                >
                <span>
                  Strada Drumul Taberei Nr. 92, Bloc C7, Sc. F, Et. 4, Ap. 216, Sector 6, Bucuresti.
                </span>
              </li>
              <li>
                <strong class="font-semibold text-highlighted"
                  >Prin intermediul firmelor de curierat</strong
                >: in orice localitate din Romania.
              </li>
            </ol>
          </div>

          <div class="space-y-2">
            <p class="font-semibold text-highlighted">Costuri de livrare:</p>
            <ul class="list-disc space-y-2 pl-5">
              <li>
                Livrarea este <strong class="font-semibold text-highlighted">GRATUITA</strong>
                pentru comenzi de minimum 200 lei (TVA inclus) si care au maxim 40kg.
              </li>
              <li>
                Pentru comenzi mai mici de 200 lei si cu greutate sub 40kg, se va aplica o taxa de
                livrare de <strong class="font-semibold text-highlighted">30,00 lei</strong> (TVA
                inclus).
              </li>
              <li>
                La comenzile mai grele de 40 kg se vor taxa kilogramele suplimentare cu
                <strong class="font-semibold text-highlighted">2 lei/kg</strong> (TVA inclus).
              </li>
            </ul>
          </div>

          <div class="space-y-2">
            <p class="font-semibold text-highlighted">Termenul standard de expediere este:</p>
            <ul class="list-disc space-y-1 pl-5">
              <li>
                24 - 48 de ore, pentru comenzile plasate in zile lucratoare (poate fi influentat de
                durata expedierii de catre curier).
              </li>
            </ul>
          </div>

          <div class="space-y-2">
            <p class="font-semibold text-highlighted">
              Transport GRATUIT pentru comenzile eligibile:
            </p>
            <ul class="list-disc space-y-1 pl-5">
              <li>Transport gratuit pentru comenzile de minimum 200 lei.</li>
            </ul>
          </div>
        </section>

        <section id="retur" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">IX. Retur</h2>
          <p class="font-medium text-highlighted">
            Dreptul de retragere (retur) este disponibil consumatorilor (persoane fizice), in termen
            de 14 zile calendaristice de la data primirii produsului, conform OUG nr. 34/2014
            privind contractele incheiate la distanta. De asemenea, returul este disponibil si
            persoanelor juridice, conform politicii comerciale.
          </p>

          <div class="space-y-2">
            <h3 class="text-base font-semibold text-highlighted">
              1. Conditii de acceptare a returului
            </h3>
            <p>
              Pentru a fi acceptat returul, produsul trebuie sa fie in aceeasi stare in care a fost
              livrat:
            </p>
            <ul class="list-disc space-y-1.5 pl-5">
              <li>nefolosit, fara urme de utilizare;</li>
              <li>fara lovituri, zgarieturi sau deteriorari;</li>
              <li>insotit de toate accesoriile cu care a fost livrat;</li>
              <li>
                in ambalajul original (acolo unde este cazul) si ambalat corespunzator pentru
                transport in siguranta.
              </li>
            </ul>
          </div>

          <div class="space-y-2">
            <h3 class="text-base font-semibold text-highlighted">2. Cum puteti solicita returul</h3>
            <p>
              <span
                >Solicitarile de retur pentru comenzile se transmit telefonic sau prin completarea
              </span>
              <NuxtLink :to="{ name: 'contact' }" class="text-primary hover:underline"
                >formularului de contact</NuxtLink
              ><span>.</span>
            </p>
            <p>
              Dupa primirea solicitarii dumneavoastra, va vom contacta in cel mai scurt timp pentru
              a stabili modalitatea de solutionare a acesteia.
            </p>
          </div>

          <div class="space-y-2">
            <h3 class="text-base font-semibold text-balance text-highlighted">
              3. Costul transportului pentru retur (suportat de client)
            </h3>
            <p>
              Costul transportului pentru retur este suportat de client si se aplica in functie de
              tipul produsului/categoriei din care face parte produsul returnat, astfel:
            </p>
            <ul class="list-disc space-y-1 pl-5">
              <li>30 lei pentru colete standard;</li>
            </ul>
            <p>
              Aceste tarife se aplica indiferent de motivul returului, in situatiile in care returul
              este solicitat de client si produsul este conform.
            </p>
          </div>

          <div class="space-y-2">
            <h3 class="text-base font-semibold text-highlighted">4. Rambursare / compensare</h3>
            <p>Dupa verificarea produsului returnat, contravaloarea acestuia va fi:</p>
            <ul class="list-disc space-y-1 pl-5">
              <li>restituita;</li>
              <li>compensata cu livrarea altor produse alese de dvs. (la solicitare).</li>
            </ul>
            <p>
              Termenul de solutionare a returului este de 14 zile de la data receptionarii
              produsului returnat.
            </p>
          </div>
        </section>

        <section id="modificari" class="scroll-mt-36 space-y-4 pt-8">
          <h2 class="text-xl font-semibold text-highlighted">X. Modificari</h2>
          <p>
            <strong class="font-semibold text-highlighted">Modificarea Termenilor. </strong>Ne
            rezervam dreptul de a modifica oricand Termenii si Conditiile. Comenzii dumneavoastra i
            se vor aplica termenii care sunt in vigoare la momentul plasarii comenzii. Versiunea cea
            mai recenta va fi disponibila in permanenta pe site.
          </p>
          <p>
            <strong class="font-semibold text-highlighted">Acuratetea detaliilor tehnice. </strong>
            Datele tehnice prezente pe site au un caracter strict informativ si pot suferi
            modificari fara o instiintare prealabila. Fotografiile produselor raman cu titlu
            orientativ.
          </p>
        </section>
      </article>
    </div>
  </UContainer>
</template>
