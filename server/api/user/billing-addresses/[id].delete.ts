import { eq, and } from 'drizzle-orm'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const id = requireRouteId(event)
  const db = useDrizzle()

  // Ensure address belongs to user
  const address = await db.query.billingAddresses.findFirst({
    where: and(
      eq(tables.billingAddresses.id, id),
      eq(tables.billingAddresses.userId, session.user.id)
    )
  })

  if (!address) {
    throw createError({ statusCode: 404, message: 'Compania nu a fost gasita.' })
  }

  await db
    .delete(tables.billingAddresses)
    .where(
      and(eq(tables.billingAddresses.id, id), eq(tables.billingAddresses.userId, session.user.id))
    )

  return { success: true }
})
