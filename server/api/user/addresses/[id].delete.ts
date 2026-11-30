import { eq, and } from 'drizzle-orm'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const id = requireRouteId(event)
  const db = useDrizzle()

  // Verify the address belongs to the user
  const address = await db.query.addresses.findFirst({
    where: and(eq(tables.addresses.id, id), eq(tables.addresses.userId, session.user.id))
  })

  if (!address) {
    throw createError({ statusCode: 404, message: 'Adresa nu a fost gasita.' })
  }

  await db.delete(tables.addresses).where(eq(tables.addresses.id, id))

  return { success: true }
})
