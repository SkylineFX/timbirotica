import { newProductSlug } from '~~/shared/constants/productRedirects'

export default eventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')

  if (!slug) {
    throw createError({ statusCode: 400, message: 'Produs invalid.' })
  }

  const findProduct = (productSlug: string) =>
    useDrizzle().query.products.findFirst({
      where: eq(tables.products.slug, productSlug),
      with: {
        brand: true,
        category: true
      }
    })

  let product = await findProduct(slug)
  // TEMPORARY, see productRedirects.ts. The page redirects to the new address.
  const newSlug = product ? undefined : newProductSlug(slug)
  if (newSlug) product = await findProduct(newSlug)

  if (!product) {
    throw createError({
      statusCode: 404,
      message: 'Produsul nu a fost gasit.'
    })
  }

  return product
})
