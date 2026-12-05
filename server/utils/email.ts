import { Resend } from 'resend'
import * as Sentry from '@sentry/nuxt'
import type { OrderNotice } from './orderEmailContent'

export interface Address {
  fullName: string
  address: string
  city: string
  county: string
  phone: string
}

export interface BillingAddress {
  // Company billing fields (present when Persoana juridica)
  companyName?: string
  cui?: string
  onrc?: string
  bankName?: string
  iban?: string
  // Individual billing fields (present when Persoana fizica)
  firstName?: string
  lastName?: string
  // Common
  address: string
  city: string
  county: string
}

export interface EmailAttachment {
  filename: string
  content: Uint8Array
}

export interface OrderEmailData {
  orderNumber: string
  customerName: string
  customerFullName?: string
  customerEmail: string
  customerPhone?: string
  total: number
  shippingCost: number
  items: Array<{ name: string; quantity: number; price: number }>
  shippingAddress?: Address
  billingAddress?: BillingAddress
  orderDate: string
  paymentMethod: string
  shippingMethod: string
  attachment?: EmailAttachment
}

/**
 * Email subject with the configured prefix. Previews set it to "[TEST] " so a
 * test email (with a real-looking proforma) can't be mistaken for a real order.
 */
function emailSubject(text: string): string {
  return `${useRuntimeConfig().emailSubjectPrefix || ''}${text}`
}

/** An email template rendered to HTML. */
async function renderEmail(...args: Parameters<typeof renderEmailComponent>): Promise<string> {
  const template = await renderEmailComponent(...args)
  return typeof template === 'string' ? template : template.html
}

/**
 * Sends one email through Resend. Without a Resend key it sends nothing and
 * gives false: local development and preview checks run without one on
 * purpose, and on the live shop it is reported to Sentry as an error. Throws
 * when Resend refuses the email.
 */
async function sendEmail(message: {
  from: string
  to: string
  replyTo?: string
  subject: string
  html: string
  attachment?: EmailAttachment
}): Promise<boolean> {
  const config = useRuntimeConfig()
  if (!config.resendApiKey) {
    console.warn('RESEND_API_KEY is not set. Skipping email dispatch.')
    if (config.public.sentryEnvironment === 'production') {
      Sentry.captureMessage('RESEND_API_KEY is not set: emails are not sent.', 'error')
    }
    return false
  }

  const { error } = await new Resend(config.resendApiKey).emails.send({
    from: message.from,
    to: message.to,
    replyTo: message.replyTo,
    subject: emailSubject(message.subject),
    html: message.html,
    attachments: message.attachment
      ? [
          {
            filename: message.attachment.filename,
            content: Buffer.from(message.attachment.content)
          }
        ]
      : undefined
  })

  if (error) {
    console.error('Resend API Error:', {
      statusCode: error.statusCode,
      name: error.name,
      message: error.message
    })
    throw new Error(error.message)
  }
  return true
}

/** The customer's order confirmation, with the proforma. Gives false when no Resend key is set (see sendEmail). */
export async function sendOrderConfirmation(data: OrderEmailData): Promise<boolean> {
  const html = await renderEmail('OrderConfirmation', {
    orderNumber: data.orderNumber,
    customerName: data.customerName,
    total: data.total,
    shippingCost: data.shippingCost,
    items: data.items,
    shippingAddress: data.shippingAddress,
    billingAddress: data.billingAddress,
    orderDate: data.orderDate,
    paymentMethod: data.paymentMethod,
    shippingMethod: data.shippingMethod,
    hasProforma: Boolean(data.attachment)
  })
  const sent = await sendEmail({
    from: 'Timbirotica <comenzi@timbirotica.ro>',
    to: data.customerEmail,
    subject: `Confirmare înregistrare comandă #${data.orderNumber}`,
    html,
    attachment: data.attachment
  })
  // No customer email address in the logs: the order number is enough to find it.
  if (sent) console.log(`Order confirmation email sent for order ${data.orderNumber}`)
  return sent
}

export async function sendEmailVerification(data: {
  email: string
  firstName: string
  verifyLink: string
}): Promise<void> {
  const html = await renderEmail('EmailVerification', {
    firstName: data.firstName,
    verifyLink: data.verifyLink
  })
  await sendEmail({
    from: 'Timbirotica <noreply@timbirotica.ro>',
    to: data.email,
    subject: 'Confirmare adresă email - Timbirotica',
    html
  })
}

/** The admin's new-order email, with the proforma. Gives false when no Resend key is set (see sendEmail). */
export async function sendNewOrderAdminNotification(data: OrderEmailData): Promise<boolean> {
  const config = useRuntimeConfig()
  const html = await renderEmail('OrderAdminNotification', {
    orderNumber: data.orderNumber,
    customerName: data.customerName,
    customerFullName: data.customerFullName,
    customerEmail: data.customerEmail,
    customerPhone: data.customerPhone,
    total: data.total,
    shippingCost: data.shippingCost,
    items: data.items,
    shippingAddress: data.shippingAddress,
    billingAddress: data.billingAddress,
    orderDate: data.orderDate,
    paymentMethod: data.paymentMethod,
    shippingMethod: data.shippingMethod
  })
  const sent = await sendEmail({
    from: 'Timbirotica <comenzi@timbirotica.ro>',
    to: config.adminEmail,
    replyTo: data.customerEmail, // Admin can reply straight to the customer
    subject: `Comanda noua #${data.orderNumber}`,
    html,
    attachment: data.attachment
  })
  if (sent) {
    console.log(
      `Admin order notification sent to ${config.adminEmail} for order ${data.orderNumber}`
    )
  }
  return sent
}

/**
 * A short order email (see OrderNotice in orderEmailContent.ts), from the order
 * address. Gives false when no Resend key is set (see sendEmail).
 */
export async function sendOrderNotice(message: {
  to: string
  replyTo?: string
  greeting?: string
  buttonLink: string
  notice: OrderNotice
}): Promise<boolean> {
  const { notice } = message
  const html = await renderEmail('OrderNotice', {
    heading: notice.heading,
    greeting: message.greeting,
    paragraphs: notice.paragraphs,
    buttonText: notice.buttonText,
    buttonLink: message.buttonLink
  })
  return sendEmail({
    from: 'Timbirotica <comenzi@timbirotica.ro>',
    to: message.to,
    replyTo: message.replyTo,
    subject: notice.subject,
    html
  })
}

export interface ContactMessageData {
  name: string
  email: string
  subject: string
  message: string
}

export async function sendContactMessage(data: ContactMessageData): Promise<void> {
  const config = useRuntimeConfig()
  const html = await renderEmail('ContactMessage', {
    name: data.name,
    email: data.email,
    subject: data.subject,
    message: data.message
  })
  const sent = await sendEmail({
    from: 'Timbirotica <noreply@timbirotica.ro>',
    to: config.adminEmail,
    replyTo: data.email, // Replies go straight to the person who wrote in
    subject: `[Contact] ${data.subject}`,
    html
  })
  // No visitor email address in the logs; the message itself has it.
  if (sent) console.log(`Contact message sent to ${config.adminEmail}`)
}

export async function sendPasswordReset(data: {
  email: string
  firstName: string
  resetLink: string
}): Promise<void> {
  const html = await renderEmail('ResetPassword', {
    firstName: data.firstName,
    resetLink: data.resetLink
  })
  await sendEmail({
    from: 'Timbirotica <noreply@timbirotica.ro>',
    to: data.email,
    subject: 'Resetare parolă - Timbirotica',
    html
  })
}
