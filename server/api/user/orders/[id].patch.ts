import { and, eq } from 'drizzle-orm'
import { emailCustomerCancel } from '../../../utils/orderEmails'
import { localizePath } from '~~/shared/utils/pagePaths'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const id = requireRouteId(event, 'ID comanda invalid.')

  const db = useDrizzle()

  const order = await db.query.orders.findFirst({
    where: and(eq(tables.orders.id, id), eq(tables.orders.userId, session.user.id))
  })

  if (!order) {
    throw createError({ statusCode: 404, message: 'Comanda nu a fost gasita.' })
  }

  if (order.status !== 'processing') {
    throw createError({ statusCode: 400, message: 'Doar comenzile in procesare pot fi anulate.' })
  }

  const updated = await changeOrderStatus(db, id, 'processing', 'cancelled')

  if (!updated) {
    throw createError({
      statusCode: 409,
      message: 'Comanda nu mai poate fi anulata. Statusul ei s-a schimbat intre timp.'
    })
  }

  // The admin hears about it by email, in the background.
  event.waitUntil(
    emailCustomerCancel(db, {
      orderId: id,
      ordersLink: `${siteOrigin(event)}${localizePath('/admin/orders')}`
    })
  )

  return updated
})
