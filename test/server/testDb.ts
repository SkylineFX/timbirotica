import { readFile } from 'node:fs/promises'
import { createClient, type Client, type InStatement } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import { sql } from 'drizzle-orm'
import { generateSQLiteDrizzleJson, generateSQLiteMigration } from 'drizzle-kit/api'
import { readMigrations } from '~~/scripts/lib/migrations'
import * as schema from '~~/server/db/schema'
import { splitIntoChunks } from '~~/shared/utils/chunk'

export type TestDb = LibSQLDatabase<typeof schema> & { $client: Client }

// libsql accepts far more than D1 does, so a query too big for production would
// still run in these tests. The test database checks both limits on every
// statement it runs, seeds included, and fails with a "D1 limit" error.
export const D1_MAX_BOUND_PARAMETERS = 100
export const D1_MAX_LIKE_PATTERN_BYTES = 50

// A quoted text or name, or a placeholder ("?" or "?2"). Quoted parts are
// matched whole, so a "?" inside one isn't counted.
const SQL_PARTS = /'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\?\d*/g

/** Throws when D1 would refuse a statement that libsql accepts. */
export function assertFitsD1(sqlText: string, args: readonly unknown[] = []): void {
  if (args.length > D1_MAX_BOUND_PARAMETERS) {
    throw new Error(
      `D1 limit: ${args.length} bound parameters, at most ${D1_MAX_BOUND_PARAMETERS}: ${sqlText.slice(0, 200)}`
    )
  }

  let lastPosition = 0
  for (const { 0: part, index } of sqlText.matchAll(SQL_PARTS)) {
    let value: unknown
    if (part.startsWith('?')) {
      // As in SQLite, a plain "?" comes after the highest position so far.
      const position = part === '?' ? lastPosition + 1 : Number(part.slice(1))
      lastPosition = Math.max(lastPosition, position)
      value = args[position - 1]
    } else if (part.startsWith("'")) {
      // In SQL, '' inside a text is one apostrophe.
      value = part.slice(1, -1).replaceAll("''", "'")
    }
    const isPattern = /\b(?:like|glob)\s*$/i.test(sqlText.slice(0, index))
    if (!isPattern || typeof value !== 'string') continue
    const bytes = new TextEncoder().encode(value).length
    if (bytes > D1_MAX_LIKE_PATTERN_BYTES) {
      throw new Error(
        `D1 limit: a LIKE or GLOB pattern of ${bytes} bytes, at most ${D1_MAX_LIKE_PATTERN_BYTES}: ${value}`
      )
    }
  }
}

function assertStatementFitsD1(statement: InStatement | [string, unknown?], extraArgs?: unknown) {
  const [text, args] = Array.isArray(statement)
    ? statement
    : typeof statement === 'string'
      ? [statement, extraArgs]
      : [statement.sql, statement.args]
  assertFitsD1(text, Array.isArray(args) ? args : Object.values(args ?? {}))
}

/** An in-memory client that checks every statement against D1's limits. */
function createCheckedClient(): Client {
  const client = createClient({ url: ':memory:' })
  const execute = client.execute.bind(client) as unknown as (
    ...params: unknown[]
  ) => ReturnType<Client['execute']>
  const batch = client.batch.bind(client)
  client.execute = (async (statement: InStatement, args?: unknown) => {
    assertStatementFitsD1(statement, args)
    return execute(statement, args)
  }) as unknown as Client['execute']
  client.batch = async (statements, mode) => {
    for (const statement of statements) assertStatementFitsD1(statement)
    return batch(statements, mode)
  }
  return client
}

export const boundParameterCount = (query: unknown): number =>
  (query as { toSQL(): { params: unknown[] } }).toSQL().params.length

let createStatements: Promise<string[]> | undefined

/**
 * The triggers that the files in server/db/migrations leave in a database, such
 * as the one that saves what an order line's product was. schema.ts can't
 * describe triggers, so the files run once on a scratch database and its
 * triggers are read back.
 */
async function migrationTriggers(): Promise<string[]> {
  const scratch = createClient({ url: ':memory:' })
  try {
    for (const migration of await readMigrations()) await scratch.executeMultiple(migration.sql)
    const { rows } = await scratch.execute(
      "SELECT sql FROM sqlite_master WHERE type = 'trigger' ORDER BY name"
    )
    return rows.map((row) => String(row.sql))
  } finally {
    scratch.close()
  }
}

/**
 * A fresh in-memory SQLite database built from server/db/schema.ts, plus the
 * migrations' triggers, with foreign keys on as in D1 and D1's limits checked
 * on every statement.
 */
export async function createTestDb(): Promise<TestDb> {
  createStatements ??= (async () => [
    ...(await generateSQLiteMigration(
      await generateSQLiteDrizzleJson({}),
      await generateSQLiteDrizzleJson(schema)
    )),
    ...(await migrationTriggers())
  ])()

  const db = drizzle(createCheckedClient(), { schema })
  await db.run(sql`PRAGMA foreign_keys = ON`)
  for (const statement of await createStatements) {
    await db.run(sql.raw(statement))
  }
  return db
}

/**
 * Runs scripts/search-fts.sql, the file applied to local, staging and
 * production: the products_fts search index and the triggers that maintain it.
 */
export async function addSearchIndex(db: TestDb): Promise<void> {
  await db.$client.executeMultiple(await readFile('scripts/search-fts.sql', 'utf8'))
}

export const TEST_USER_ID = 1
export const TEST_CART_ID = 1

/** Adds one user, an empty cart for that user, and products with ids 1..productCount. */
export async function seedUserCartAndProducts(db: TestDb, productCount: number): Promise<void> {
  const now = new Date()
  await db.insert(schema.users).values({
    id: TEST_USER_ID,
    firstName: 'Test',
    email: 'test@example.com',
    password: 'x',
    createdAt: now
  })
  const products = Array.from({ length: productCount }, (_, i) => ({
    id: i + 1,
    name: `Produs ${i + 1}`,
    slug: `produs-${i + 1}`,
    price: 9.99,
    createdAt: now
  }))
  // 7 parameters per product: 10 of them fit D1's limit.
  for (const chunk of splitIntoChunks(products, 10)) {
    await db.insert(schema.products).values(chunk)
  }
  await db
    .insert(schema.carts)
    .values({ id: TEST_CART_ID, userId: TEST_USER_ID, createdAt: now, updatedAt: now })
}
