export default defineEventHandler(async (event) => {
  const session = await requireSignedIn(event)

  const userId = session.user.id
  const db = useDrizzle()

  // Find or create cart
  const cart = await findCart(db, userId)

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
