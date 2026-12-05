import * as Sentry from '@sentry/nuxt'
import { readOrderEmailSource, resendOrderConfirmation } from '../../../../utils/orderEmails'

// "Retrimite emailul": sends the order's confirmation, with its proforma, to the
// customer again, and records when (orders.confirmation_sent_at).
export default eventHandler(async (event) => {
  await requireAdminSession(event)

  const id = requireRouteId(event, 'ID comanda invalid.')

  const db = useDrizzle()
  const source = await readOrderEmailSource(db, id)
  if (!source) {
    throw createError({ statusCode: 404, message: 'Comanda nu a fost gasita.' })
  }

  let sentAt: Date | null
  try {
    sentAt = await resendOrderConfirmation(db, source)
  } catch (err) {
    console.error(`Sending the confirmation of order ${source.orderNumber} again failed:`, err)
    Sentry.captureException(err, {
      tags: { area: 'order-email', orderNumber: source.orderNumber }
    })
    throw createError({
      statusCode: 502,
      message: 'Emailul nu a putut fi trimis. Incearca din nou mai tarziu.'
    })
  }
  if (!sentAt) {
    throw createError({ statusCode: 503, message: 'Trimiterea emailurilor nu este configurata.' })
  }

  return { confirmationSentAt: sentAt }
})
