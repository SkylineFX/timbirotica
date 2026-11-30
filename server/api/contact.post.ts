import { contactPayloadSchema } from '~~/shared/schemas/contact'
import { sendContactMessage } from '../utils/email'

export default defineEventHandler(async (event) => {
  const { turnstileToken, ...payload } = await readBodyWithSchema(event, contactPayloadSchema)

  // Cloudflare Turnstile verification — rejects bots before sending an email.
  const turnstile = await verifyTurnstileToken(turnstileToken, event)
  if (!turnstile.success) {
    throw createError({
      statusCode: 400,
      message: 'Verificare esuata. Reincarca pagina si incearca din nou.'
    })
  }

  try {
    await sendContactMessage(payload)
  } catch (err) {
    // Keep the visitor-facing message generic,
    // preserve the real cause so it reaches Sentry
    console.error('Failed to send contact message', err)
    throw createError({
      statusCode: 500,
      message: 'Mesajul nu a putut fi trimis. Incearca din nou mai tarziu.',
      cause: err
    })
  }

  return { success: true }
})
