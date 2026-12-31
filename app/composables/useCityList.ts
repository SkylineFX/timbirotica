// The cities of the county an address form shows (the checkout and the
// account), loaded at once for a saved address. A new county clears the city,
// which belongs to the old one. The checkout loads the counties once and passes
// them down, so the fields render at once when they appear (an awaited load
// here made them pop in after a switch, moving the cards below).
export function useCityList(place: Ref<{ county?: string; city?: string }>) {
  const cities = ref<string[]>([])
  const loadingCities = ref(false)

  watch(
    () => place.value.county,
    async (county, oldCounty) => {
      if (oldCounty !== undefined && county !== oldCounty) place.value.city = ''
      cities.value = []
      if (!county) {
        loadingCities.value = false
        return
      }
      loadingCities.value = true
      try {
        const list = await $fetch('/api/locations/cities', { params: { countyName: county } })
        // A newer county was picked meanwhile.
        if (place.value.county === county) cities.value = list.map((c) => c.name)
      } catch {
        // The field stays empty; switching counties retries.
      } finally {
        if (place.value.county === county) loadingCities.value = false
      }
    },
    { immediate: true }
  )

  return { cities, loadingCities }
}
