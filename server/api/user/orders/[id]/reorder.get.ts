import { and, eq } from 'drizzle-orm'

// The check before "Comanda din nou": each product of one of the customer's
// orders next to the product today (server/utils/cartReorder.ts).
export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const id = requireRouteId(event, 'ID comanda invalid.')
  const db = useDrizzle()

  const order = await db.query.orders.findFirst({
    where: and(eq(tables.orders.id, id), eq(tables.orders.userId, session.user.id)),
    columns: { id: true }
  })

  if (!order) {
    throw createError({ statusCode: 404, message: 'Comanda nu a fost gasita.' })
  }

  return { lines: await readReorderReview(db, id) }
})
