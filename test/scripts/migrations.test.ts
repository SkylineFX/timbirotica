import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient, type Client } from '@libsql/client'
import { generateSQLiteDrizzleJson, generateSQLiteMigration } from 'drizzle-kit/api'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  applyMigration,
  findPendingMigrations,
  readMigrations,
  type Migration
} from '~~/scripts/lib/migrations'
import * as schema from '~~/server/db/schema'
import { createTestDb } from '../server/testDb'

// A file, not :memory:, because libsql opens a new connection after a
// transaction, and an in-memory database would be lost with the old one.
let folder: string
let client: Client

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'migrations-'))
  client = createClient({ url: `file:${join(folder, 'shop.sqlite')}` })
})
afterEach(async () => {
  client.close()
  await rm(folder, { recursive: true, force: true })
})

async function applyAll(migrations: readonly Migration[]) {
  for (const migration of migrations) await applyMigration(client, migration)
}

const recordedNames = async () =>
  (await client.execute('SELECT name FROM d1_migrations ORDER BY id')).rows.map((row) => row.name)

/** Every table's columns, foreign keys and indexes, in an order that doesn't depend on how it was made. */
async function structureOf(database: Client) {
  const tables = await database.execute(
    `SELECT name FROM sqlite_master WHERE type = 'table'
     AND name NOT LIKE 'sqlite_%' AND name <> 'd1_migrations' ORDER BY name`
  )
  const structure: Record<string, unknown[]> = {}
  for (const name of tables.rows.map((row) => String(row.name))) {
    const queries = [
      `SELECT name, type, "notnull", dflt_value, pk FROM pragma_table_info('${name}') ORDER BY name`,
      `SELECT "table", "from", "to", on_update, on_delete FROM pragma_foreign_key_list('${name}') ORDER BY "from"`,
      `SELECT l.name, l."unique", l.partial, (SELECT group_concat(i.name) FROM pragma_index_info(l.name) i) AS columns
       FROM pragma_index_list('${name}') l ORDER BY l.name`
    ]
    structure[name] = []
    for (const query of queries) {
      const { columns, rows } = await database.execute(query)
      structure[name].push(rows.map((row) => columns.map((column) => row[column])))
    }
  }
  return structure
}

describe('the files in server/db/migrations', () => {
  it('make the database that schema.ts describes', async () => {
    await applyAll(await readMigrations())

    const expected = await structureOf((await createTestDb()).$client)
    expect(Object.keys(expected).length).toBeGreaterThan(10)
    expect(await structureOf(client)).toEqual(expected)
  })

  it('leave nothing for `npm run db:generate` to add', async () => {
    const read = async (file: string) =>
      JSON.parse(await readFile(join('server/db/migrations/meta', file), 'utf8'))
    const { entries } = (await read('_journal.json')) as { entries: { idx: number; tag: string }[] }
    const migrations = await readMigrations()
    expect(entries.map(({ tag }) => `${tag}.sql`)).toEqual(migrations.map(({ name }) => name))

    const latest = String(entries.at(-1)!.idx).padStart(4, '0')
    const missing = await generateSQLiteMigration(
      await read(`${latest}_snapshot.json`),
      await generateSQLiteDrizzleJson(schema)
    )
    expect(missing).toEqual([])
  })

  it("save what each order line's product is, even when old code saves the line", async () => {
    // A migration that rebuilds order_items drops the order_items_snapshot
    // trigger with the old table, and this test fails. One that rebuilds
    // products without dropping the trigger first fails to run.
    await applyAll(await readMigrations())
    await client.executeMultiple(`
      INSERT INTO users (id, first_name, email, password, createdAt) VALUES (1, 'T', 't@example.com', 'x', 0);
      INSERT INTO products (id, name, slug, sku, price, images, created_at)
        VALUES (1, 'Agenda 2026', 'agenda', 'EGO1', 10, '["/a.jpg","/b.jpg"]', 0);
      INSERT INTO orders (id, user_id, order_number, total, created_at) VALUES (1, 1, 'T1', 10, 0);
      INSERT INTO order_items (order_id, product_id, quantity, price_at_buy) VALUES (1, 1, 1, 10);
      UPDATE products SET name = 'Agenda 2027', sku = 'EGO2', images = '["/c.jpg"]' WHERE id = 1;
    `)

    const { rows } = await client.execute(
      `SELECT product_name, product_sku, product_image, o.vat_rate
       FROM order_items JOIN orders o ON o.id = order_id`
    )
    expect(rows.map((row) => Object.values(row))).toEqual([['Agenda 2026', 'EGO1', '/a.jpg', 21]])
  })

  it('count the confirmation of every order placed before 0006 as sent, and of none after', async () => {
    const all = await readMigrations()
    const at = all.findIndex(({ name }) => name.startsWith('0006_'))
    await applyAll(all.slice(0, at))
    await client.executeMultiple(`
      INSERT INTO users (id, first_name, email, password, createdAt) VALUES (1, 'T', 't@example.com', 'x', 0);
      INSERT INTO orders (id, user_id, order_number, total, created_at) VALUES (1, 1, 'OLD1', 10, 1764000000);
    `)
    await applyAll(all.slice(at))
    await client.execute(
      "INSERT INTO orders (id, user_id, order_number, total, created_at) VALUES (2, 1, 'NEW1', 10, 1765000000)"
    )

    const { rows } = await client.execute(
      'SELECT order_number, confirmation_sent_at FROM orders ORDER BY id'
    )
    expect(rows.map((row) => Object.values(row))).toEqual([
      ['OLD1', 1764000000],
      ['NEW1', null]
    ])
  })

  it('start with one that keeps the tables and rows a database already has', async () => {
    const [baseline] = await readMigrations()
    await client.executeMultiple(baseline!.sql)
    await client.execute(
      "INSERT INTO brands (id, name, slug) VALUES (1, 'Ego', 'ego'), (2, 'Leitz', 'leitz')"
    )
    const before = await structureOf(client)

    await applyMigration(client, baseline!)

    expect(await structureOf(client)).toEqual(before)
    const brands = await client.execute('SELECT slug FROM brands ORDER BY id')
    expect(brands.rows.map((row) => row.slug)).toEqual(['ego', 'leitz'])
  })
})

describe('applying migrations', () => {
  const first = { name: '0000_first.sql', sql: 'CREATE TABLE a (id integer);' }
  const second = {
    name: '0001_second.sql',
    sql: 'INSERT INTO a VALUES (1), (1);\n--> statement-breakpoint\nCREATE INDEX a_id ON a (id);'
  }

  it('only reads while looking for the ones that have not run', async () => {
    expect(await findPendingMigrations(client, [first, second])).toEqual([first, second])
    expect((await client.execute('SELECT name FROM sqlite_master')).rows).toEqual([])
  })

  it('records each one, so it is not run again', async () => {
    await applyMigration(client, first)
    expect(await findPendingMigrations(client, [first, second])).toEqual([second])

    await applyMigration(client, second)
    expect(await findPendingMigrations(client, [first, second])).toEqual([])
    expect(await recordedNames()).toEqual([first.name, second.name])
  })

  it('changes nothing when one fails, and keeps those before it', async () => {
    await applyAll([first, second])
    const broken = {
      name: '0002_broken.sql',
      sql: `CREATE TABLE b (id integer);
--> statement-breakpoint
CREATE UNIQUE INDEX a_id_unique ON a (id);`
    }

    await expect(applyMigration(client, broken)).rejects.toThrow(/UNIQUE constraint failed/)

    expect(await recordedNames()).toEqual([first.name, second.name])
    expect(Object.keys(await structureOf(client))).toEqual(['a'])
    expect((await client.execute('SELECT id FROM a')).rows).toHaveLength(2)
  })
})
