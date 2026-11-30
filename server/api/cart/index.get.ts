export default defineEventHandler(async (event) => {
  const session = await requireSignedIn(event)

  const userId = session.user.id
  const db = useDrizzle()

  // Find or create cart
  const cart = await db.query.carts.findFirst({
    where: eq(tables.carts.userId, userId),
    with: {
      items: {
        with: {
          product: {
            // The long description isn't shown in the cart.
            columns: { description: false },
            // The cart links each line to /c/<category slug>/<product slug>.
            with: { category: { columns: { slug: true } } }
          }
        }
      }
    }
  })

  // We don't necessarily need to create it on read if it's empty,
  // but it simplifies things to return a standard structure.
  if (!cart) {
    return {
      id: null,
      items: []
    }
  }

  return cart
})
