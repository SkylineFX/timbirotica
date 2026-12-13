// The counties, and the cities of the county a form shows, for the checkout's
// address and company fields. A new county clears the city, which belongs to
// the old one.
export async function useLocationLists(place: Ref<{ county: string | undefined; city: string }>) {
  const { data: counties } = await useFetch('/api/locations/counties', { key: 'counties' })
  const countyNames = computed(() => counties.value?.map((c) => c.name) ?? [])
  const cities = ref<string[]>([])
  const loadingCities = ref(false)

  watch(
    () => place.value.county,
    async (county, oldCounty) => {
      if (oldCounty !== undefined && county !== oldCounty) place.value.city = ''
      cities.value = []
      if (!county) return
      loadingCities.value = true
      try {
        const list = await $fetch('/api/locations/cities', { params: { countyName: county } })
        // A newer county was picked meanwhile.
        if (place.value.county === county) cities.value = list.map((c) => c.name)
      } catch {
        // The field stays empty; picking the county again retries.
      } finally {
        loadingCities.value = false
      }
    },
    { immediate: true }
  )

  return { countyNames, cities, loadingCities }
}
