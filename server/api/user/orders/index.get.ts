import { desc, eq } from 'drizzle-orm'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const userId = session.user.id

  const userOrders = await useDrizzle().query.orders.findMany({
    where: eq(tables.orders.userId, userId),
    orderBy: [desc(tables.orders.createdAt)],
    with: {
      items: {
        // The order the lines were saved in, as in the proforma.
        orderBy: (items, { asc }) => [asc(items.id)],
        with: {
          product: {
            columns: ORDER_LINE_PRODUCT_COLUMNS,
            with: {
              category: { columns: { slug: true } }
            }
          }
        }
      },
      user: { columns: { firstName: true, lastName: true, phone: true } }
    }
  })

  return userOrders.map((order) => ({ ...order, items: order.items.map(orderLineView) }))
})
