/// <reference types="vite/client" />
import * as h3 from 'h3'
import bcrypt from 'bcryptjs'
import { and, eq, inArray, or, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import * as authSession from '../../../node_modules/nuxt-auth-utils/dist/runtime/server/utils/session.js'
import * as authPassword from '../../../node_modules/nuxt-auth-utils/dist/runtime/server/utils/password.js'
import { testRuntimeConfig, useRuntimeConfig } from './nuxtImports'
import { createTestDb, type TestDb } from '../testDb'

// Runs the shop's real request handlers (server/api), with the real middleware
// (server/middleware) and real session cookies, on the in-memory test database.
// It stands in for what Nitro does around them: the auto-imported helpers, the
// routes taken from the file names, the error answers and event.waitUntil. The
// Workers runtime and D1 themselves are left to the preview check.

/** The Turnstile token that passes in handler tests; any other is refused. */
export const TURNSTILE_PASS = 'turnstile-test-pass'

let currentDb: TestDb | undefined

/** Each email the handlers rendered: the template's name and what it was given. */
export const renderedEmails: Array<{ template: string; props: Record<string, unknown> }> = []

// What Nitro auto-imports: h3, the Drizzle helpers server/utils/db.ts re-exports,
// nuxt-auth-utils, the Nuxt and module helpers, then every file in server/utils.
// db.ts itself needs NuxtHub's database, so useDrizzle and tables are set here.
Object.assign(globalThis, h3, { and, eq, inArray, or, sql }, authSession, authPassword, {
  useRuntimeConfig,
  tables: schema,
  useDrizzle: () => {
    if (!currentDb) throw new Error('openShop() first')
    return currentDb
  },
  renderEmailComponent: async (template: string, props: Record<string, unknown>) => {
    renderedEmails.push({ template, props })
    return `<p>${template}</p>`
  },
  verifyTurnstileToken: async (token: string) => ({ success: token === TURNSTILE_PASS })
})
// No test reaches the internet: an outside request fails at once. The proforma's
// fonts come from the CDN, so order emails go without the PDF here; the PDF has
// its own tests (test/server/proforma.test.ts).
globalThis.fetch = async (input: RequestInfo | URL) => {
  const url = input instanceof Request ? input.url : String(input)
  throw new Error(`No network in handler tests: ${url}`)
}
// Nitro auto-imports shared/utils as well.
const autoImported = import.meta.glob<Record<string, unknown>>([
  '../../../server/utils/*.ts',
  '!../../../server/utils/db.ts',
  '../../../shared/utils/*.ts'
])
for (const load of Object.values(autoImported)) Object.assign(globalThis, await load())

type Handler = h3.EventHandler
type HandlerModule = { default: Handler }

const apiFiles = import.meta.glob<HandlerModule>('../../../server/api/**/*.ts')
const middlewareFiles = import.meta.glob<HandlerModule>('../../../server/middleware/*.ts')

/** The method and address Nitro gives a file in server/api ("[id]" becomes ":id"). */
export function routeOfFile(file: string): { method: h3.RouterMethod | 'all'; path: string } {
  const [, name = '', method] =
    file
      .replace(/^.*?\/server(?=\/api\/|\/middleware\/)/, '')
      .replace(/\.ts$/, '')
      .match(/^(.*?)(?:\.(get|post|put|patch|delete))?$/) ?? []
  const path = (name.replace(/\/index$/, '') || '/').replace(/\[(\w+)\]/g, ':$1')
  return { method: (method as h3.RouterMethod | undefined) ?? 'all', path }
}

/** Every route in server/api, as Nitro would serve it. */
export const apiRoutes = Object.keys(apiFiles).map(routeOfFile)

/** Answers an error the way Nitro does for an API request: its status, and { statusCode, message, data }. */
function withNitroErrors(handler: Handler, serverErrors: unknown[]): Handler {
  return h3.eventHandler(async (event) => {
    try {
      return await handler(event)
    } catch (caught) {
      const error = h3.createError(caught as Error)
      if (error.statusCode >= 500) serverErrors.push(caught)
      h3.setResponseStatus(event, error.statusCode)
      // Like Nitro in production, a throw not made with createError shows nothing of itself.
      if (!h3.isError(caught)) return { statusCode: error.statusCode, message: 'Server Error' }
      return { statusCode: error.statusCode, message: error.message, data: error.data }
    }
  })
}

export interface Answer<Body = Record<string, unknown>> {
  status: number
  body: Body
  headers: Headers
}

/** A browser: keeps its cookies between requests, like a real one. */
export class Browser {
  private cookies = new Map<string, string>()

  constructor(private readonly shop: Shop) {}

  async request<Body = Record<string, unknown>>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {}
  ): Promise<Answer<Body>> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    const response = await this.shop.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      })
    )
    for (const line of response.headers.getSetCookie()) {
      const [pair = '', ...attributes] = line.split(';').map((part) => part.trim())
      const [name = '', value = ''] = pair.split('=')
      const expired = attributes.some(
        (a) => /^max-age=0$/i.test(a) || /^expires=thu, 01 jan 1970/i.test(a)
      )
      if (!value || expired) this.cookies.delete(name)
      else this.cookies.set(name, value)
    }
    const text = await response.text()
    let parsed: unknown = text
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      // Not JSON (a PDF, a redirect): keep the text.
    }
    return { status: response.status, body: parsed as Body, headers: response.headers }
  }

  get = <Body = Record<string, unknown>>(path: string, headers?: Record<string, string>) =>
    this.request<Body>('GET', path, undefined, headers)
  post = <Body = Record<string, unknown>>(
    path: string,
    body?: unknown,
    headers?: Record<string, string>
  ) => this.request<Body>('POST', path, body ?? {}, headers)
  put = <Body = Record<string, unknown>>(path: string, body?: unknown) =>
    this.request<Body>('PUT', path, body ?? {})
  patch = <Body = Record<string, unknown>>(path: string, body?: unknown) =>
    this.request<Body>('PATCH', path, body ?? {})
  delete = <Body = Record<string, unknown>>(path: string) => this.request<Body>('DELETE', path)

  /** Signs in as a user the way the login endpoint does, without a password. */
  async signInAs(userId: number, { remember = false } = {}): Promise<void> {
    const answer = await this.request('POST', `/__test/sign-in/${userId}?remember=${remember}`)
    if (answer.status !== 200) throw new Error(`sign-in failed: ${answer.status}`)
  }

  hasSession(): boolean {
    return this.cookies.has(testRuntimeConfig.session.name)
  }
}

export interface Shop {
  db: TestDb
  handle: (request: Request) => Promise<Response>
  /** A new browser with no cookies. */
  browser: () => Browser
  /** Waits for the work handlers left in event.waitUntil, such as emails. */
  settle: () => Promise<void>
  /** Errors that became a 500 answer, to show why a test failed. */
  serverErrors: unknown[]
}

/** A shop on a new, empty test database. */
export async function openShop(): Promise<Shop> {
  const db = await createTestDb()
  currentDb = db
  renderedEmails.length = 0
  const background: Promise<unknown>[] = []
  const serverErrors: unknown[] = []

  const app = h3.createApp({
    onRequest: (event) => {
      Object.assign(event, { waitUntil: (work: Promise<unknown>) => void background.push(work) })
    }
  })
  // Nitro runs the middleware files in name order, before the route.
  for (const file of Object.keys(middlewareFiles).sort()) {
    const load = middlewareFiles[file]!
    app.use(
      withNitroErrors(
        h3.lazyEventHandler(async () => (await load()).default),
        serverErrors
      )
    )
  }

  const router = h3.createRouter({ preemptive: true })
  for (const [file, load] of Object.entries(apiFiles)) {
    const { method, path } = routeOfFile(file)
    const handler = withNitroErrors(
      h3.lazyEventHandler(async () => (await load()).default),
      serverErrors
    )
    if (method === 'all') router.use(path, handler)
    else router[method](path, handler)
  }
  // Signs in the way server/api/login.post.ts does, for tests that aren't about signing in.
  router.post(
    '/__test/sign-in/:id',
    h3.eventHandler(async (event) => {
      const id = Number(h3.getRouterParam(event, 'id'))
      const user = await db.query.users.findFirst({ where: eq(schema.users.id, id) })
      if (!user) throw h3.createError({ statusCode: 404 })
      const remember = h3.getQuery(event).remember === 'true'
      const g = globalThis as unknown as {
        saveUserSession: (event: h3.H3Event, data: unknown) => Promise<unknown>
        newSessionGuard: (hash: string, remember: boolean) => unknown
      }
      await g.saveUserSession(event, {
        user: { id: user.id, firstName: user.firstName, lastName: user.lastName, role: user.role },
        secure: g.newSessionGuard(user.password, remember)
      })
      return { ok: true }
    })
  )
  // Nuxt's page renderer answers every address no handler takes, including a
  // known address asked with the wrong method: for /api, a 404.
  router.use(
    '/**',
    h3.eventHandler((event) => {
      throw h3.createError({ statusCode: 404, message: `Page not found: ${event.path}` })
    })
  )
  app.use(withNitroErrors(router.handler, serverErrors))

  const shop: Shop = {
    db,
    handle: h3.toWebHandler(app),
    browser: () => new Browser(shop),
    settle: async () => {
      while (background.length) await Promise.allSettled(background.splice(0))
    },
    serverErrors
  }
  return shop
}

/** A user who can order: confirmed email, with this password. Gives the user's id. */
export async function addCustomer(
  db: TestDb,
  {
    email = 'ana@example.com',
    password = 'Parola-Buna-123',
    verified = true,
    role = 'user',
    firstName = 'Ana'
  } = {}
): Promise<number> {
  const [user] = await db
    .insert(schema.users)
    .values({
      firstName,
      lastName: 'Pop',
      email,
      // Cost 4 keeps the tests fast; bcrypt compares any cost.
      password: bcrypt.hashSync(password, 4),
      role,
      emailVerifiedAt: verified ? new Date() : null,
      createdAt: new Date()
    })
    .returning({ id: schema.users.id })
  return user!.id
}

/** Products with ids 1..count, in stock, at the given price. */
export async function addProducts(
  db: TestDb,
  count: number,
  { price = 10, stock = 5 } = {}
): Promise<void> {
  const now = new Date()
  const rows = Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Produs ${i + 1}`,
    slug: `produs-${i + 1}`,
    sku: `SKU-${i + 1}`,
    price,
    stock,
    createdAt: now
  }))
  // 8 parameters per product: 10 of them fit D1's limit.
  for (let i = 0; i < rows.length; i += 10)
    await db.insert(schema.products).values(rows.slice(i, i + 10))
}

/** A saved personal address for a user. Gives its id. */
export async function addAddress(
  db: TestDb,
  userId: number,
  street = 'Strada Lunga 1'
): Promise<number> {
  const [row] = await db
    .insert(schema.addresses)
    .values({
      userId,
      firstName: 'Ana',
      lastName: 'Pop',
      phone: '0700000001',
      street,
      city: 'Brasov',
      county: 'Brasov',
      createdAt: new Date()
    })
    .returning({ id: schema.addresses.id })
  return row!.id
}

/** A saved company for a user. Gives its id. */
export async function addCompany(db: TestDb, userId: number): Promise<number> {
  const [row] = await db
    .insert(schema.billingAddresses)
    .values({
      userId,
      companyName: 'Firma SRL',
      cui: '12345678',
      street: 'Bulevardul 3',
      city: 'Cluj-Napoca',
      county: 'Cluj',
      createdAt: new Date()
    })
    .returning({ id: schema.billingAddresses.id })
  return row!.id
}
