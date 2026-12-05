import { asc, eq } from 'drizzle-orm'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as Sentry from '@sentry/nuxt'
import * as schema from '../db/schema'
import {
  sendNewOrderAdminNotification,
  sendOrderConfirmation,
  sendOrderNotice,
  type OrderEmailData
} from './email'
import {
  customerCancelNotice,
  customerStatusNotice,
  orderEmailData,
  type OrderEmailSource
} from './orderEmailContent'
import { orderLineView, ORDER_LINE_PRODUCT_COLUMNS } from './orderLines'
import { markConfirmationSent } from './orderWrites'
import { generateProformaPdf } from './proforma'
import { withRetries } from './retry'
import type { OrderStatus } from '~~/shared/constants/order'

// Sends the order emails. Each email is tried up to 3 times (withRetries); a
// last failure is logged and sent to Sentry. Without a Resend key nothing is
// sent (local development, preview checks).

type Db = LibSQLDatabase<typeof schema>

function reportFailure(err: unknown, orderNumber: string): void {
  console.error(`An email for order ${orderNumber} failed after every try:`, err)
  Sentry.captureException(err, { tags: { area: 'order-email', orderNumber } })
}

/** The order's confirmation and admin emails, with the proforma, or without it if it can't be made. */
async function withProforma(source: OrderEmailSource): Promise<OrderEmailData> {
  const { email, proforma } = orderEmailData(source)
  try {
    const content = await generateProformaPdf(proforma)
    return { ...email, attachment: { filename: `Proforma-${source.orderNumber}.pdf`, content } }
  } catch (err) {
    console.error('Proforma PDF generation failed (the emails go without it):', err)
    Sentry.captureException(err, {
      tags: { area: 'order-proforma', orderNumber: source.orderNumber }
    })
    return email
  }
}

/** Sends the customer's confirmation and records when. Gives that time, or null without a Resend key. */
async function sendConfirmation(db: Db, data: OrderEmailData): Promise<Date | null> {
  if (!(await withRetries(() => sendOrderConfirmation(data)))) return null
  const sentAt = new Date()
  await markConfirmationSent(db, { orderNumber: data.orderNumber, sentAt })
  return sentAt
}

/**
 * Emails a new order: the confirmation with the proforma to the customer, and
 * the order to the admin. One failing doesn't stop the other. Run it in
 * `event.waitUntil`, once the order is saved.
 */
export async function dispatchOrderEmails(db: Db, source: OrderEmailSource): Promise<void> {
  const data = await withProforma(source)
  await Promise.all([
    sendConfirmation(db, data).catch((err) => reportFailure(err, source.orderNumber)),
    withRetries(() => sendNewOrderAdminNotification(data)).catch((err) =>
      reportFailure(err, source.orderNumber)
    )
  ])
}

/** A saved order, read for its emails, or undefined if there is none with this id. */
export async function readOrderEmailSource(
  db: Db,
  orderId: number
): Promise<OrderEmailSource | undefined> {
  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.id, orderId),
    with: {
      // The order the lines were saved in, as in the first email.
      items: {
        orderBy: (items) => [asc(items.id)],
        with: { product: { columns: ORDER_LINE_PRODUCT_COLUMNS } }
      },
      user: { columns: { firstName: true, lastName: true, email: true, phone: true } }
    }
  })
  if (!order) return undefined
  return {
    ...order,
    lines: order.items.map(orderLineView).map(({ name, quantity, priceAtBuy }) => ({
      name,
      quantity,
      priceAtBuy
    }))
  }
}

/**
 * Sends a saved order's confirmation again, with its proforma (the admin's
 * "Retrimite emailul"). Gives when it was sent, or null without a Resend key.
 * Throws when every try fails.
 */
export async function resendOrderConfirmation(
  db: Db,
  source: OrderEmailSource
): Promise<Date | null> {
  return sendConfirmation(db, await withProforma(source))
}

/**
 * Emails the customer that an admin changed their order's status, for the
 * statuses that send one (CUSTOMER_EMAIL_STATUSES). Run it in `event.waitUntil`.
 */
export async function emailStatusChange(
  db: Db,
  { orderId, status, ordersLink }: { orderId: number; status: OrderStatus; ordersLink: string }
): Promise<void> {
  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.id, orderId),
    columns: { orderNumber: true, shippingMethod: true, paymentMethod: true },
    with: { user: { columns: { firstName: true, email: true } } }
  })
  const notice = order && customerStatusNotice({ ...order, status })
  if (!order || !notice) return
  await withRetries(() =>
    sendOrderNotice({
      to: order.user.email,
      greeting: `Salut ${order.user.firstName},`,
      buttonLink: ordersLink,
      notice
    })
  ).catch((err) => reportFailure(err, order.orderNumber))
}

/** Emails the admin that a customer cancelled their own order. Run it in `event.waitUntil`. */
export async function emailCustomerCancel(
  db: Db,
  { orderId, ordersLink }: { orderId: number; ordersLink: string }
): Promise<void> {
  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.id, orderId),
    columns: { orderNumber: true, createdAt: true, total: true },
    with: { user: { columns: { firstName: true, lastName: true, email: true } } }
  })
  if (!order) return
  const notice = customerCancelNotice({
    ...order,
    customerName: `${order.user.firstName} ${order.user.lastName}`.trim(),
    customerEmail: order.user.email
  })
  await withRetries(() =>
    sendOrderNotice({
      to: useRuntimeConfig().adminEmail,
      // The admin can reply straight to the customer.
      replyTo: order.user.email,
      buttonLink: ordersLink,
      notice
    })
  ).catch((err) => reportFailure(err, order.orderNumber))
}
