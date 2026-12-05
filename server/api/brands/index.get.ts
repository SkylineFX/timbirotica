import { localizePath } from '~~/shared/utils/pagePaths'

export default eventHandler(async () => {
  const brands = await useDrizzle().select().from(tables.brands)

  return brands.map((brand) => ({
    label: brand.name,
    to: `${localizePath('/brands')}/${brand.slug}`,
    image: brand.image
  }))
})
