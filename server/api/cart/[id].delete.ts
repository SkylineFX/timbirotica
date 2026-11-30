export default defineEventHandler(async (event) => {
  const session = await requireSignedIn(event)

  const itemId = requireRouteId(event)
  const db = useDrizzle()

  const item = await db.query.cartItems.findFirst({
    where: eq(tables.cartItems.id, itemId),
    with: {
      cart: true
    }
  })

  if (!item || item.cart.userId !== session.user.id) {
    throw createError({ status: 404, message: 'Produsul nu mai este in cos.' })
  }

  await db.delete(tables.cartItems).where(eq(tables.cartItems.id, itemId))

  return { success: true }
})
