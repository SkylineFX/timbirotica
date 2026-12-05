export default defineNuxtRouteMiddleware(async (to) => {
  const { user, loggedIn, fetch: refreshSession } = useUserSession()

  if (import.meta.client) {
    await refreshSession()
  }

  if (!loggedIn.value) {
    return navigateTo({ name: 'user-login', query: { redirect: to.fullPath } })
  }
  if (user.value?.role !== 'admin') {
    return navigateTo({ name: 'index' })
  }
})
