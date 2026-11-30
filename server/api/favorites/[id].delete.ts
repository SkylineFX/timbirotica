export default defineEventHandler(async (event) => {
  const session = await requireSignedIn(event)

  const id = requireRouteId(event)
  const db = useDrizzle()

  // We delete based on the favorite ID (pk) AND ensuring it belongs to the user
  await db
    .delete(tables.favorites)
    .where(and(eq(tables.favorites.id, id), eq(tables.favorites.userId, session.user.id)))

  return { success: true }
})
