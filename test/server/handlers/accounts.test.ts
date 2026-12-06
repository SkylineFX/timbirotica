import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { ACCOUNT_HEADER } from '~~/shared/utils/shownAccount'
import {
  addCustomer,
  apiRoutes,
  openShop,
  renderedEmails,
  TURNSTILE_PASS,
  type Browser,
  type Shop
} from './harness'

let shop: Shop
let visitor: Browser

const PASSWORD = 'Parola-Buna-123'
const signUp = (overrides: Record<string, unknown> = {}) =>
  visitor.post('/api/register', {
    firstName: 'Ana',
    lastName: 'Pop',
    phone: '0700000001',
    email: 'ana@example.com',
    password: PASSWORD,
    turnstileToken: TURNSTILE_PASS,
    ...overrides
  })
const signIn = (browser: Browser, overrides: Record<string, unknown> = {}) =>
  browser.post('/api/login', {
    email: 'ana@example.com',
    password: PASSWORD,
    turnstileToken: TURNSTILE_PASS,
    ...overrides
  })
/** The token at the end of the link in the last email rendered with this template. */
const linkToken = (template: string, prop: string) => {
  const email = renderedEmails.filter((e) => e.template === template).at(-1)
  return new URL(String(email?.props[prop])).searchParams.get('token')
}

beforeEach(async () => {
  shop = await openShop()
  visitor = shop.browser()
})

// Background work (emails) finishes inside its own test.
afterEach(async () => {
  vi.useRealTimers()
  await shop.settle()
})

describe('registering and confirming the email', () => {
  it('creates the account, signs it in and confirms it through the emailed link, once', async () => {
    const answer = await signUp()
    expect(answer.status, JSON.stringify(answer.body)).toBe(200)
    expect(visitor.hasSession()).toBe(true)
    expect((await visitor.get('/api/auth/verification-status')).body).toMatchObject({
      verified: false
    })

    const token = linkToken('EmailVerification', 'verifyLink')
    expect(token).toBeTruthy()
    expect(String(renderedEmails.at(-1)?.props.verifyLink)).toMatch(
      /^https:\/\/shop\.example\/cont\/confirmare-email\?token=/
    )
    expect((await visitor.post('/api/auth/verify-email', { token })).body).toEqual({
      verified: true
    })
    expect((await visitor.get('/api/auth/verification-status')).body).toMatchObject({
      verified: true
    })

    const again = await visitor.post('/api/auth/verify-email', { token })
    expect([again.status, again.body.message]).toEqual([
      400,
      'Link de confirmare invalid sau deja folosit.'
    ])
  })

  it('refuses a used address, a weak password and a failed Turnstile check', async () => {
    await signUp()
    const taken = await shop.browser().post('/api/register', {
      firstName: 'Ana',
      lastName: 'Pop',
      phone: '0700000001',
      email: 'ANA@example.com',
      password: PASSWORD,
      turnstileToken: TURNSTILE_PASS
    })
    expect([taken.status, taken.body.message]).toEqual([
      400,
      'Exista deja un cont cu aceasta adresa de email.'
    ])

    const weak = await signUp({ email: 'alt@example.com', password: 'parola' })
    expect(weak.status).toBe(400)
    expect(weak.body.message).toMatch(/Parola trebuie/)

    const bot = await signUp({ email: 'bot@example.com', turnstileToken: 'wrong' })
    expect([bot.status, bot.body.message]).toEqual([
      400,
      'Verificare esuata. Reincarca pagina si incearca din nou.'
    ])
  })

  it('refuses an expired confirmation link', async () => {
    await signUp()
    const token = linkToken('EmailVerification', 'verifyLink')
    await shop.db
      .update(schema.emailVerificationTokens)
      .set({ expiresAt: Math.floor(Date.now() / 1000) - 10 }) // seconds
    const answer = await visitor.post('/api/auth/verify-email', { token })
    expect([answer.status, answer.body.message]).toEqual([
      400,
      'Linkul de confirmare a expirat. Solicita unul nou.'
    ])
  })
})

describe('signing in', () => {
  beforeEach(async () => {
    await addCustomer(shop.db, { password: PASSWORD })
  })

  it('signs in with the right password, also with the address typed in capitals', async () => {
    const answer = await signIn(visitor, { email: 'ANA@Example.com' })
    expect(answer.status).toBe(200)
    expect((await visitor.get('/api/user')).body).toMatchObject({
      email: 'ana@example.com',
      hasPassword: true
    })
  })

  it('gives one answer for a wrong password, an unknown address and a Google-only account', async () => {
    await addCustomer(shop.db, { email: 'google@example.com' })
    await shop.db
      .update(schema.users)
      .set({ password: 'OAUTH_USER' })
      .where(eq(schema.users.email, 'google@example.com'))
    for (const attempt of [
      { password: 'Gresita-123' },
      { email: 'nimeni@example.com' },
      { email: 'google@example.com', password: 'OAUTH_USER' }
    ]) {
      const answer = await signIn(shop.browser(), attempt)
      expect([answer.status, answer.body.message]).toEqual([
        401,
        'Adresa de email sau parola incorecta.'
      ])
    }
    const bot = await signIn(shop.browser(), { turnstileToken: 'wrong' })
    expect(bot.status).toBe(400)
  })

  it('keeps the cookie after the browser closes only with "Tine-ma minte", also after a profile change', async () => {
    const expiresOf = (answer: { headers: Headers }) =>
      answer.headers
        .getSetCookie()
        .find((c) => c.startsWith('nuxt-session='))
        ?.match(/expires=([^;]+)/i)?.[1]

    expect(expiresOf(await signIn(visitor))).toBeUndefined()
    const remembered = shop.browser()
    const days =
      (Date.parse(expiresOf(await signIn(remembered, { remember: true }))!) - Date.now()) /
      86_400_000
    expect(Math.round(days)).toBe(30)

    const updated = await remembered.put('/api/user', {
      firstName: 'Ana',
      lastName: 'Pop',
      phone: '0711111111'
    })
    expect(updated.status).toBe(200)
    expect(expiresOf(updated)).toBeDefined()
  })

  it('signs a session out once it expires', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() })
    await signIn(visitor)
    vi.setSystemTime(Date.now() + 8 * 86_400_000)
    expect((await visitor.get('/api/user')).status).toBe(401)
  })
})

describe('changing and resetting the password', () => {
  let userId: number
  beforeEach(async () => {
    userId = await addCustomer(shop.db, { password: PASSWORD })
  })

  it('signs out the other devices, and keeps this one signed in', async () => {
    const phone = shop.browser()
    await signIn(visitor)
    await signIn(phone)

    const wrong = await visitor.put('/api/user/password', {
      currentPassword: 'Gresita-123',
      newPassword: 'Parola-Noua-456'
    })
    expect([wrong.status, wrong.body.message]).toEqual([401, 'Parola curenta este incorecta.'])
    const same = await visitor.put('/api/user/password', {
      currentPassword: PASSWORD,
      newPassword: PASSWORD
    })
    expect(same.status).toBe(400)

    expect(
      (
        await visitor.put('/api/user/password', {
          currentPassword: PASSWORD,
          newPassword: 'Parola-Noua-456'
        })
      ).status
    ).toBe(200)
    expect((await visitor.get('/api/user')).status).toBe(200)
    expect((await phone.get('/api/user')).status).toBe(401)
    expect((await signIn(shop.browser(), { password: 'Parola-Noua-456' })).status).toBe(200)
  })

  it('tells a Google-only account to ask for a password link instead', async () => {
    await shop.db
      .update(schema.users)
      .set({ password: 'OAUTH_USER' })
      .where(eq(schema.users.id, userId))
    await visitor.signInAs(userId)
    const answer = await visitor.put('/api/user/password', {
      currentPassword: 'x',
      newPassword: 'Parola-Noua-456'
    })
    expect([answer.status, answer.body.message]).toEqual([
      400,
      'Contul tau nu are inca o parola. Cere pe email un link ca sa setezi una.'
    ])
  })

  it('resets it through the emailed link, which works once, and gives one answer for any address', async () => {
    const generic = {
      message:
        'Daca adresa de email exista in sistemul nostru, vei primi un link de resetare in cateva minute.'
    }
    const unknown = await visitor.post('/api/auth/forgot-password', {
      email: 'nimeni@example.com',
      turnstileToken: TURNSTILE_PASS
    })
    const known = await visitor.post('/api/auth/forgot-password', {
      email: 'ana@example.com',
      turnstileToken: TURNSTILE_PASS
    })
    expect([unknown.body, known.body]).toEqual([generic, generic])
    await shop.settle()

    // Asked again within a minute: no second email, the first link still works.
    await visitor.post('/api/auth/forgot-password', {
      email: 'ana@example.com',
      turnstileToken: TURNSTILE_PASS
    })
    await shop.settle()
    expect(renderedEmails.filter((e) => e.template === 'ResetPassword')).toHaveLength(1)

    const token = linkToken('ResetPassword', 'resetLink')
    expect(
      (await visitor.post('/api/auth/reset-password', { token, password: 'Parola-Noua-456' }))
        .status
    ).toBe(200)
    const again = await visitor.post('/api/auth/reset-password', {
      token,
      password: 'Parola-Alta-789'
    })
    expect([again.status, again.body.message]).toEqual([400, 'Link invalid sau expirat.'])
    expect((await signIn(shop.browser())).status).toBe(401)
    expect((await signIn(shop.browser(), { password: 'Parola-Noua-456' })).status).toBe(200)
    // The link went to the address, so using it also confirms it.
    expect((await shop.db.query.users.findFirst())!.emailVerifiedAt).toBeInstanceOf(Date)
  })

  it('refuses an expired reset link', async () => {
    await visitor.post('/api/auth/forgot-password', {
      email: 'ana@example.com',
      turnstileToken: TURNSTILE_PASS
    })
    await shop.settle()
    const token = linkToken('ResetPassword', 'resetLink')
    await shop.db
      .update(schema.passwordResetTokens)
      .set({ expiresAt: Math.floor(Date.now() / 1000) - 10 }) // seconds
    const answer = await visitor.post('/api/auth/reset-password', {
      token,
      password: 'Parola-Noua-456'
    })
    expect([answer.status, answer.body.message]).toEqual([
      400,
      'Link-ul de resetare a expirat. Te rugam sa soliciti unul nou.'
    ])
  })
})

describe('sessions checked against the database', () => {
  it('signs out an admin whose role was taken away, and a deleted account', async () => {
    const adminId = await addCustomer(shop.db, { email: 'admin@example.com', role: 'admin' })
    await visitor.signInAs(adminId)
    expect((await visitor.get('/api/admin/orders/pending-count')).status).toBe(200)
    await shop.db.update(schema.users).set({ role: 'user' }).where(eq(schema.users.id, adminId))
    expect((await visitor.get('/api/admin/orders/pending-count')).status).toBe(401)

    const goneId = await addCustomer(shop.db, { email: 'gone@example.com' })
    const gone = shop.browser()
    await gone.signInAs(goneId)
    await shop.db.delete(schema.users).where(eq(schema.users.id, goneId))
    expect((await gone.get('/api/user')).status).toBe(401)
  })

  it('refuses a request from a page that shows another account', async () => {
    const userId = await addCustomer(shop.db)
    await visitor.signInAs(userId)
    expect((await visitor.get('/api/user', { [ACCOUNT_HEADER]: String(userId) })).status).toBe(200)
    const stale = await visitor.get('/api/user', { [ACCOUNT_HEADER]: 'guest' })
    expect([stale.status, stale.body.data]).toEqual([409, { accountChanged: true }])
    // A page with no header (an older tab) isn't checked.
    expect((await visitor.get('/api/user')).status).toBe(200)
  })
})

describe('the admin pages', () => {
  const adminRoutes = apiRoutes.filter((r) => r.path.startsWith('/api/admin/'))
  const call = (browser: Browser, method: string, path: string) =>
    browser.request(
      method === 'all' ? 'GET' : method.toUpperCase(),
      path.replace(/:\w+/g, '1'),
      method === 'get' ? undefined : {}
    )

  it('refuse guests and customers on every admin route', async () => {
    expect(adminRoutes.length).toBeGreaterThan(5)
    const customer = shop.browser()
    await customer.signInAs(await addCustomer(shop.db))
    for (const { method, path } of adminRoutes) {
      expect((await call(shop.browser(), method, path)).status, `${method} ${path}`).toBe(401)
      expect((await call(customer, method, path)).status, `${method} ${path}`).toBe(403)
    }
  })

  it('refuse admin addresses with no handler, so the middleware itself is checked', async () => {
    const customer = shop.browser()
    await customer.signInAs(await addCustomer(shop.db))
    for (const path of ['/api/admin/nope', '/api/%61dmin/nope', '/api/admin']) {
      expect((await shop.browser().get(path)).status, path).toBe(401)
      expect((await customer.get(path)).status, path).toBe(403)
    }
    // The path is decoded before the middleware, as in Nitro.
    expect((await customer.get('/api/%61dmin/orders')).status).toBe(403)
  })

  it('refuse a customer who writes the address with escaped letters', async () => {
    const customer = shop.browser()
    await customer.signInAs(await addCustomer(shop.db))
    for (const path of [
      '/api/%61dmin/orders',
      '/api/admin%2Forders',
      '/api//admin/orders',
      '/api/ADMIN/orders'
    ]) {
      expect([401, 403, 404], path).toContain((await customer.get(path)).status)
    }
  })

  it('let an admin through on every admin route', async () => {
    const admin = shop.browser()
    await admin.signInAs(await addCustomer(shop.db, { email: 'admin@example.com', role: 'admin' }))
    for (const { method, path } of adminRoutes) {
      const { status } = await call(admin, method, path)
      expect([401, 403], `${method} ${path}`).not.toContain(status)
      expect(status, `${method} ${path}`).toBeLessThan(500)
    }
    expect(shop.serverErrors).toEqual([])
  })
})
