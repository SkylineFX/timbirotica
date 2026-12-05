import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { buildOrderWrites } from '~~/server/utils/orderWrites'
import type { OrderEmailSource } from '~~/server/utils/orderEmailContent'
import {
  createTestDb,
  seedUserCartAndProducts,
  TEST_CART_ID,
  TEST_USER_ID,
  type TestDb
} from './testDb'

// The real sending code on a test database, with Resend, the proforma and
// Sentry replaced, and no waits between tries.
const email = vi.hoisted(() => ({
  sendOrderConfirmation: vi.fn<(data: unknown) => Promise<boolean>>(),
  sendNewOrderAdminNotification: vi.fn<(data: unknown) => Promise<boolean>>(),
  sendOrderNotice: vi.fn<(data: unknown) => Promise<boolean>>()
}))
const sentry = vi.hoisted(() => ({ captureException: vi.fn() }))
vi.mock('~~/server/utils/email', () => email)
vi.mock('~~/server/utils/proforma', async (actual) => ({
  ...(await actual<typeof import('~~/server/utils/proforma')>()),
  generateProformaPdf: async () => new Uint8Array([1])
}))
vi.mock('~~/server/utils/retry', async (actual) => {
  const { withRetries } = await actual<typeof import('~~/server/utils/retry')>()
  return { withRetries: <T>(attempt: () => Promise<T>) => withRetries(attempt, [0, 0]) }
})
vi.mock('@sentry/nuxt', () => sentry)

const { dispatchOrderEmails, readOrderEmailSource, resendOrderConfirmation } =
  await import('~~/server/utils/orderEmails')

let db: TestDb
let source: OrderEmailSource

const sentAt = async () =>
  (
    await db
      .select({ at: schema.orders.confirmationSentAt })
      .from(schema.orders)
      .where(eq(schema.orders.orderNumber, 'MAIL0001'))
  )[0]!.at

beforeEach(async () => {
  vi.clearAllMocks()
  db = await createTestDb()
  await seedUserCartAndProducts(db, 1)
  await db.insert(schema.cartItems).values({ cartId: TEST_CART_ID, productId: 1, quantity: 1 })
  await db.batch(
    buildOrderWrites(db, {
      order: {
        userId: TEST_USER_ID,
        orderNumber: 'MAIL0001',
        total: 9.99,
        vatRate: 21,
        createdAt: new Date()
      },
      lines: [{ productId: 1, quantity: 1, priceAtBuy: 9.99 }],
      cartId: TEST_CART_ID
    })
  )
  const [order] = await db.select({ id: schema.orders.id }).from(schema.orders)
  source = (await readOrderEmailSource(db, order!.id))!
})

describe('dispatchOrderEmails', () => {
  it('records the confirmation once Resend has taken it, and sends the admin email', async () => {
    email.sendOrderConfirmation.mockResolvedValue(true)
    email.sendNewOrderAdminNotification.mockResolvedValue(true)
    await dispatchOrderEmails(db, source)

    expect(await sentAt()).toBeInstanceOf(Date)
    expect(email.sendOrderConfirmation).toHaveBeenCalledOnce()
    expect(email.sendOrderConfirmation.mock.calls[0]![0]).toMatchObject({
      orderNumber: 'MAIL0001',
      attachment: { filename: 'Proforma-MAIL0001.pdf' }
    })
    expect(email.sendNewOrderAdminNotification).toHaveBeenCalledOnce()
  })

  it('records nothing and tries once without a Resend key', async () => {
    email.sendOrderConfirmation.mockResolvedValue(false)
    email.sendNewOrderAdminNotification.mockResolvedValue(false)
    await dispatchOrderEmails(db, source)

    expect(await sentAt()).toBeNull()
    expect(email.sendOrderConfirmation).toHaveBeenCalledOnce()
  })

  it('tries 3 times, records nothing and reports it, and still sends the admin email', async () => {
    email.sendOrderConfirmation.mockRejectedValue(new Error('Resend is down'))
    email.sendNewOrderAdminNotification.mockResolvedValue(true)
    await dispatchOrderEmails(db, source)

    expect(await sentAt()).toBeNull()
    expect(email.sendOrderConfirmation).toHaveBeenCalledTimes(3)
    expect(sentry.captureException).toHaveBeenCalledOnce()
    expect(email.sendNewOrderAdminNotification).toHaveBeenCalledOnce()
  })

  it('records a confirmation that works on its second try', async () => {
    email.sendOrderConfirmation.mockRejectedValueOnce(new Error('timeout')).mockResolvedValue(true)
    email.sendNewOrderAdminNotification.mockResolvedValue(true)
    await dispatchOrderEmails(db, source)

    expect(await sentAt()).toBeInstanceOf(Date)
    expect(sentry.captureException).not.toHaveBeenCalled()
  })
})

describe('resendOrderConfirmation', () => {
  it('gives the time it recorded, or null without a Resend key', async () => {
    email.sendOrderConfirmation.mockResolvedValue(false)
    expect(await resendOrderConfirmation(db, source)).toBeNull()
    expect(await sentAt()).toBeNull()

    email.sendOrderConfirmation.mockResolvedValue(true)
    const at = await resendOrderConfirmation(db, source)
    expect(at).toBeInstanceOf(Date)
    expect((await sentAt())?.getTime()).toBe(Math.floor(at!.getTime() / 1000) * 1000)
  })

  it('throws when every try fails', async () => {
    email.sendOrderConfirmation.mockRejectedValue(new Error('Resend is down'))
    await expect(resendOrderConfirmation(db, source)).rejects.toThrow('Resend is down')
    expect(await sentAt()).toBeNull()
  })
})
