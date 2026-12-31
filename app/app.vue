<script setup>
import { absoluteUrl, canonicalUrl } from '~~/shared/utils/seo'

const config = useRuntimeConfig()

useHead({
  titleTemplate: (title) =>
    title ? `${title} · Timbirotica` : 'Timbirotica · Articole de birotica si papetarie',
  bodyAttrs: {
    class: 'bg-page min-h-screen'
  }
})

useSeoMeta({
  description:
    'Produse de birotica si papetarie la preturi avantajoase. Cumpara online cu livrare in toata Romania.',
  ogSiteName: 'Timbirotica',
  ogType: 'website',
  ogLocale: 'ro_RO',
  // The logo, until there is a proper 1200x630 share image. Product pages
  // replace it with the product's photo. No size here: those pages would
  // otherwise inherit it for a photo of another size.
  ogImage: absoluteUrl(config.public.siteUrl, '/logo.png'),
  twitterCard: 'summary'
})

const { loggedIn } = useUserSession()
const route = useRoute()
const router = useRouter()
const toast = useToast()

// Every page names its canonical address, without filter, sort or page size
// parameters, and gives the same address as og:url.
const canonical = computed(() => canonicalUrl(config.public.siteUrl, route.path, route.query))
useHead({ link: [{ rel: 'canonical', href: canonical }] })
useSeoMeta({ ogUrl: canonical })

// Google sign-in ends with a server redirect to /?login=google (or
// google-new for a new account), so no form handler is there to confirm it.
// Show the same toast as the login and register forms, then drop the
// parameter so a reload doesn't repeat it. A link that carries the parameter
// shows nothing to a visitor who isn't signed in.
function announceGoogleLogin() {
  const login = route.query.login
  if (login !== 'google' && login !== 'google-new') return
  if (loggedIn.value) {
    toast.add(
      login === 'google-new'
        ? {
            title: 'Inregistrare reusita',
            description: 'Contul tau a fost creat cu Google.',
            color: 'success'
          }
        : { title: 'Autentificare reusita', color: 'success' }
    )
  }
  const { login: _, ...query } = route.query
  router.replace({ query })
}

onMounted(announceGoogleLogin)
</script>

<template>
  <UApp :toaster="{ duration: 2500, expand: false, progress: false }" :locale="uiLocale">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
