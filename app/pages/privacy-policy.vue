<script setup lang="ts">
useSeoMeta({
  title: 'Politica de confidentialitate',
  description: 'Politica de confidentialitate si utilizare a datelor cu caracter personal.',
  ogTitle: 'Politica de confidentialitate · Timbirotica',
  ogDescription: 'Politica de confidentialitate si utilizare a datelor cu caracter personal.'
})

const sections = [
  { id: 'operator', label: 'I. Operatorul responsabil' },
  { id: 'cookies', label: 'II. Politica de cookies' },
  { id: 'categorii', label: 'III. Categoriile de date' },
  { id: 'retentie', label: 'IV. Durata de retentie' },
  { id: 'terti', label: 'V. Destinatari si terti' },
  { id: 'drepturi', label: 'VI. Drepturile dumneavoastra' }
]
</script>

<template>
  <UContainer class="max-w-5xl py-8 lg:py-12">
    <header class="mb-8 border-b border-default pb-6">
      <h1 class="text-3xl font-bold text-highlighted lg:text-4xl">Politica de confidentialitate</h1>
      <p class="mt-2 text-sm text-muted">Ultima actualizare: Decembrie 2026</p>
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
        <section id="operator" class="scroll-mt-36 space-y-4 pb-8">
          <h2 class="text-xl font-semibold text-highlighted">I. Operatorul responsabil</h2>
          <p>
            In relatia cu datele dumneavoastra cu caracter personal, responsabilul este societatea
            comerciala <strong class="font-semibold text-highlighted">Eurotimalex SRL</strong>, cu
            sediul in
            <strong class="font-semibold text-highlighted"
              >Strada Drumul Taberei Nr. 92, Bloc C7, Sc. F, Et. 4, Ap. 216, Sector 6,
              Bucuresti</strong
            >. Compania noastra functioneaza pe teritoriul Romaniei, fiind inregistrata la Registrul
            Comertului sub numarul
            <strong class="font-mono font-semibold text-highlighted">J2005017160400</strong>, cu
            Codul Unic de Inregistrare
            <strong class="font-mono font-semibold text-highlighted">RO18034200</strong>.
          </p>
          <p>
            Ne angajam sa implementam masuri tehnice si organizatorice adecvate pentru a proteja
            datele personale ale tuturor utilizatorilor nostri impotriva distrugerii accidentale sau
            ilegale, a pierderii, modificarii, dezvaluirii sau accesului neautorizat.
          </p>
          <p>
            <span>
              Acest document are rolul de a va informa detaliat cu privire la prelucrarea datelor
              dumneavoastra cu caracter personal, in contextul utilizarii acestui site web si a
              plasarii de comenzi pentru produsele pe care le comercializam. Aceasta politica
              functioneaza cumulativ cu sectiunea de
            </span>
            <NuxtLink :to="{ name: 'terms-and-conditions' }" class="text-primary hover:underline"
              >Termeni si Conditii</NuxtLink
            ><span>.</span>
          </p>
          <p>
            <span>
              Pentru orice intrebari sau pentru exercitarea drepturilor descrise mai jos, ne puteti
              contacta la
            </span>
            <a href="mailto:eurotimalex@yahoo.com" class="text-primary hover:underline"
              >eurotimalex@yahoo.com</a
            ><span>.</span>
          </p>
        </section>

        <section id="cookies" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">II. Politica de cookies</h2>
          <p>
            Un modul cookie este un fisier text de mici dimensiuni salvat pe computerul
            dumneavoastra. Platforma noastra utilizeaza exclusiv cookie-uri
            <strong class="font-semibold text-highlighted">strict necesare</strong> pentru
            functionarea site-ului, fara a crea profile personalizate sau a colecta date pentru
            publicitate.
          </p>
          <ul class="list-disc space-y-2 pl-5">
            <li>
              <strong class="font-semibold text-highlighted"
                >Cookie de sesiune (autentificare):</strong
              >
              un cookie HTTP-only criptat, setat dupa autentificarea in cont. Permite mentinerea
              conectarii intre pagini. Expira la inchiderea browserului, dar cel tarziu dupa 7 zile,
              sau dupa 30 de zile daca bifati &quot;Tine-ma minte&quot; ori va autentificati cu
              Google. Schimbarea sau resetarea parolei inchide sesiunile deschise pe alte
              dispozitive.
            </li>
            <li>
              <strong class="font-semibold text-highlighted"
                >Cookie de confirmare (&bdquo;cookie-consent&quot;):</strong
              >
              retine faptul ca ati luat la cunostinta utilizarea cookie-urilor, pentru a nu va mai
              afisa banner-ul informativ. Valabilitate 1 an.
            </li>
          </ul>
          <p>
            <strong class="font-semibold text-highlighted">Produse vazute recent:</strong> browserul
            dumneavoastra pastreaza, in memoria locala (localStorage), lista ultimelor 12 produse
            deschise pe site, pentru a vi le arata pe pagina unui produs. Lista nu este salvata pe
            serverele noastre si nu este folosita pentru publicitate. O puteti sterge oricand cu
            &bdquo;Sterge istoricul&quot; de pe pagina unui produs sau din setarile browserului.
          </p>
          <p class="max-w-[65ch] text-sm text-muted">
            Nu folosim cookie-uri de analiza, urmarire publicitara sau retele sociale. Puteti
            gestiona acceptul cookie-urilor din setarile oricarui browser standard, insa respingerea
            cookie-ului de sesiune va bloca autentificarea in cont si plasarea comenzilor.
          </p>
        </section>

        <section id="categorii" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">
            III. Categoriile de date supuse prelucrarii
          </h2>
          <p>
            Prelucram doar datele pe care ni le furnizati direct prin formularele site-ului.
            <strong class="font-semibold text-highlighted"
              >Nu colectam si nu stocam adresa IP, sau alti identificatori tehnici ai
              dispozitivului.</strong
            >
          </p>

          <div class="space-y-2">
            <h3 class="text-base font-semibold text-highlighted">
              A. Date de cont si identificare
            </h3>
            <ul class="list-disc space-y-1.5 pl-5">
              <li>
                <strong class="font-semibold text-highlighted">La inregistrare:</strong> prenume,
                nume, adresa de e-mail, numar de telefon.
              </li>
            </ul>
          </div>

          <div class="space-y-2">
            <h3 class="text-base font-semibold text-highlighted">
              B. Date de comanda, livrare si facturare
            </h3>
            <ul class="list-disc space-y-1.5 pl-5">
              <li>
                <strong class="font-semibold text-highlighted">Adrese salvate:</strong> nume,
                prenume, telefon, judet, localitate, strada si cod postal.
              </li>
              <li>
                <strong class="font-semibold text-highlighted"
                  >Date de facturare pentru persoane juridice:</strong
                >
                denumire companie, CUI, ONRC, optional banca si IBAN, adresa fiscala.
              </li>
              <li>
                <strong class="font-semibold text-highlighted">Detalii comanda:</strong> numar
                comanda, produse, cantitati, pret la momentul achizitiei, metoda de livrare, metoda
                de plata, status.
              </li>
            </ul>
          </div>

          <div class="space-y-2">
            <h3 class="text-base font-semibold text-highlighted">C. Activitate de cumparare</h3>
            <ul class="list-disc space-y-1.5 pl-5">
              <li>
                <strong class="font-semibold text-highlighted">Cos de cumparaturi:</strong>
                produsele si cantitatile retinute in cosul curent, asociate contului.
              </li>
              <li>
                <strong class="font-semibold text-highlighted">Favorite:</strong> produsele pe care
                le-ati marcat ca favorite, asociate contului.
              </li>
            </ul>
          </div>
        </section>

        <section id="retentie" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">IV. Durata de retentie</h2>
          <p>
            Datele cu caracter personal sunt pastrate doar pe durata necesara scopului prelucrarii
            si a obligatiilor legale aplicabile in Romania:
          </p>
          <ul class="list-disc space-y-2 pl-5">
            <li>
              <strong class="font-semibold text-highlighted">Cont de utilizator:</strong> pana la
              solicitarea expresa de stergere (&quot;dreptul de a fi uitat&quot;) sau dezactivarea
              contului.
            </li>
            <li>
              <strong class="font-semibold text-highlighted"
                >Date privind comenzile si documentele fiscale:</strong
              >
              10 ani, conform obligatiilor de arhivare din legislatia fiscala romana.
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Cos de cumparaturi:</strong> continutul
              cosului este sters automat la finalizarea comenzii. Cosurile abandonate sunt sterse
              dupa 90 de zile de inactivitate.
            </li>
            <li>
              <strong class="font-semibold text-highlighted"
                >Token-uri de resetare a parolei:</strong
              >
              maxim 1 ora; sterse imediat dupa utilizare.
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Cookie de sesiune:</strong> pana la
              inchiderea browser-ului, cel mult 7 zile, sau 30 de zile (cu &quot;Tine-ma minte&quot;
              sau autentificare Google).
            </li>
            <li>
              <strong class="font-semibold text-highlighted"
                >Cookie &bdquo;cookie-consent&quot;:</strong
              >
              1 an de la confirmare.
            </li>
          </ul>
        </section>

        <section id="terti" class="scroll-mt-36 space-y-4 py-8">
          <h2 class="text-xl font-semibold text-highlighted">
            V. Destinatari si transferuri catre terti
          </h2>
          <p>
            Nu vindem si nu inchiriem datele dumneavoastra. Impartasim strict informatiile necesare,
            in scopul functionarii optime a magazinului online:
          </p>
          <ul class="list-disc space-y-2 pl-5">
            <li>
              <strong class="font-semibold text-highlighted">Resend</strong> (furnizor servicii
              e-mail).
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Agentii de curierat</strong>, atunci
              cand alegeti livrarea prin curier: numele, telefonul si adresa de livrare necesare
              expedierii.
            </li>
          </ul>
          <p class="max-w-[65ch] text-sm text-muted">
            Toti acesti furnizori proceseaza datele exclusiv pentru a ne ajuta sa prestam serviciul,
            in baza unor masuri de securitate adecvate.
          </p>
        </section>

        <section id="drepturi" class="scroll-mt-36 space-y-4 pt-8">
          <h2 class="text-xl font-semibold text-highlighted">VI. Drepturile dumneavoastra</h2>
          <p>
            Conform Regulamentului UE 2016/679 (GDPR) si legislatiei romane, aveti urmatoarele
            drepturi cu privire la datele dumneavoastra:
          </p>

          <ul class="list-disc space-y-2.5 pl-5">
            <li>
              <strong class="font-semibold text-highlighted">Dreptul la informare:</strong> de a
              primi detalii privind activitatile de prelucrare efectuate de Eurotimalex SRL, conform
              celor descrise in prezentul document.
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Dreptul de acces la date:</strong> de a
              obtine confirmarea prelucrarii si o copie a datelor pe care le detinem despre
              dumneavoastra.
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Dreptul la rectificare:</strong> de a
              corecta datele inexacte sau de a completa datele incomplete.
            </li>
            <li>
              <strong class="font-semibold text-highlighted"
                >Dreptul la stergerea datelor (&bdquo;dreptul de a fi uitat&quot;):</strong
              >
              in conditiile prevazute de GDPR. Anumite date (ex. comenzile si documentele fiscale)
              trebuie pastrate conform obligatiilor legale de arhivare.
            </li>
            <li>
              <strong class="font-semibold text-highlighted"
                >Dreptul la portabilitatea datelor:</strong
              >
              de a primi datele intr-un format structurat, uzual si care poate fi citit automat, sau
              de a le transmite altui operator.
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Dreptul la opozitie:</strong> de a va
              opune prelucrarii datelor pe baza interesului legitim al operatorului.
            </li>
            <li>
              <strong class="font-semibold text-highlighted"
                >Dreptul de a nu fi supus unei decizii individuale automate:</strong
              >
              nu folosim profilare sau decizii automate care produc efecte juridice.
            </li>
            <li>
              <strong class="font-semibold text-highlighted">Dreptul de a va adresa </strong>
              <span
                >Autoritatii Nationale de Supraveghere a Prelucrarii Datelor cu Caracter Personal
                (</span
              >
              <a
                href="https://www.dataprotection.ro/"
                target="_blank"
                rel="noopener noreferrer"
                class="font-medium text-primary hover:underline"
                >ANSPDCP</a
              ><span>) sau instantelor competente.</span>
            </li>
          </ul>

          <p>
            <span
              >Pentru exercitarea oricaruia dintre drepturile de mai sus, ne puteti contacta la
            </span>
            <a href="mailto:eurotimalex@yahoo.com" class="text-primary hover:underline"
              >eurotimalex@yahoo.com</a
            >
            <span> sau prin </span>
            <NuxtLink :to="{ name: 'contact' }" class="text-primary hover:underline"
              >formularul de contact</NuxtLink
            ><span>. Raspundem solicitarilor in maximum 30 de zile.</span>
          </p>
        </section>
      </article>
    </div>
  </UContainer>
</template>
