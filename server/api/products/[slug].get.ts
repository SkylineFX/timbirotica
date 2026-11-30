export default eventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')

  if (!slug) {
    throw createError({ statusCode: 400, message: 'Produs invalid.' })
  }

  const product = await useDrizzle().query.products.findFirst({
    where: eq(tables.products.slug, slug),
    with: {
      brand: true,
      category: true
    }
  })

  if (!product) {
    throw createError({
      statusCode: 404,
      message: 'Produsul nu a fost gasit.'
    })
  }

  return product
})
