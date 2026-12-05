import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { emailStatusChange } from '../../../utils/orderEmails'
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_VALUES,
  canChangeOrderStatus
} from '~~/shared/constants/order'
import { localizePath } from '~~/shared/utils/pagePaths'

const bodySchema = z.object({
  status: z.enum(ORDER_STATUS_VALUES)
})

export default eventHandler(async (event) => {
  await requireAdminSession(event)

  const id = requireRouteId(event, 'ID comanda invalid.')

  const { status } = await readBodyWithSchema(event, bodySchema)

  const db = useDrizzle()
  const order = await db.query.orders.findFirst({
    where: eq(tables.orders.id, id),
    columns: { status: true, shippingMethod: true }
  })

  if (!order) {
    throw createError({ statusCode: 404, message: 'Comanda nu a fost gasita.' })
  }

  if (!canChangeOrderStatus(order.status, status, order.shippingMethod)) {
    const from = ORDER_STATUS_LABEL[order.status] ?? order.status
    // The current status goes back too, for an admin page showing an older one.
    throw createError({
      statusCode: 400,
      message: `Statusul nu poate fi schimbat din ${from} in ${ORDER_STATUS_LABEL[status]}.`,
      data: { status: order.status }
    })
  }

  const updated = await changeOrderStatus(db, id, order.status, status)

  if (!updated) {
    const current = await db.query.orders.findFirst({
      where: eq(tables.orders.id, id),
      columns: { status: true }
    })
    throw createError({
      statusCode: 409,
      message: 'Statusul comenzii s-a schimbat intre timp.',
      data: { status: current?.status }
    })
  }

  // The customer hears about the new status by email, for the statuses that
  // send one, in the background.
  event.waitUntil(
    emailStatusChange(db, {
      orderId: id,
      status,
      ordersLink: `${siteOrigin(event)}${localizePath('/user/orders')}`
    })
  )

  return updated
})
