import { eq } from 'drizzle-orm'
import { generateProformaPdf, proformaCustomerFromSnapshots } from '../../../../utils/proforma'

export default eventHandler(async (event) => {
  await requireAdminSession(event)

  const id = requireRouteId(event, 'ID comanda invalid.')

  const db = useDrizzle()
  const order = await db.query.orders.findFirst({
    where: eq(tables.orders.id, id),
    with: {
      items: {
        // The order the lines were saved in, as in the proforma sent by email.
        orderBy: (items, { asc }) => [asc(items.id)],
        with: { product: { columns: ORDER_LINE_PRODUCT_COLUMNS } }
      },
      user: { columns: { firstName: true, lastName: true } }
    }
  })

  if (!order) {
    throw createError({ statusCode: 404, message: 'Comanda nu a fost gasita.' })
  }

  const customer = proformaCustomerFromSnapshots(
    order.billingAddressSnapshot,
    order.shippingAddressSnapshot,
    order.user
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
