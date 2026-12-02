import { and, eq } from 'drizzle-orm'
import { generateProformaPdf, proformaCustomerFromSnapshots } from '../../../../utils/proforma'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const id = requireRouteId(event, 'ID comanda invalid.')

  const db = useDrizzle()
  const order = await db.query.orders.findFirst({
    where: and(eq(tables.orders.id, id), eq(tables.orders.userId, session.user.id)),
    with: {
      items: {
        // The order the lines were saved in, as in the proforma sent by email.
        orderBy: (items, { asc }) => [asc(items.id)],
        with: { product: { columns: ORDER_LINE_PRODUCT_COLUMNS } }
      }
    }
  })

  if (!order) {
    throw createError({ statusCode: 404, message: 'Comanda nu a fost gasita.' })
  }

  const user = await db.query.users.findFirst({
    where: eq(tables.users.id, session.user.id),
    columns: { firstName: true, lastName: true }
  })

  if (!user) {
    throw createError({ statusCode: 404, message: 'Utilizatorul nu a fost gasit.' })
  }

  const customer = proformaCustomerFromSnapshots(
    order.billingAddressSnapshot,
    order.shippingAddressSnapshot,
    user
  )

  const pdf = await generateProformaPdf({
    orderNumber: order.orderNumber,
    orderDate: order.createdAt,
    paymentMethod: order.paymentMethod,
    shippingMethod: order.shippingMethod,
    shippingCost: order.shippingCost,
    total: order.total,
    vatRate: order.vatRate,
    items: order.items.map(orderLineView).map((line) => ({
      name: line.name,
      quantity: line.quantity,
      priceAtBuy: line.priceAtBuy,
      nameIsCurrent: !line.recorded
    })),
    customer
  })

  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(
    event,
    'Content-Disposition',
    `attachment; filename="Proforma-${order.orderNumber}.pdf"`
  )
  return pdf
})
