import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Client } from '@libsql/client'

export interface Migration {
  name: string
  sql: string
}

/** The migration files, oldest first: their names start with a number. */
export async function readMigrations(directory = 'server/db/migrations'): Promise<Migration[]> {
  const names = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort()
  return Promise.all(
    names.map(async (name) => ({ name, sql: await readFile(join(directory, name), 'utf8') }))
  )
}

// The same table and names as `wrangler d1 migrations` uses on staging and
// production, so all three databases keep the same record.
const CREATE_RECORD = `CREATE TABLE IF NOT EXISTS d1_migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
)`

/** The migrations that haven't run on this database. Only reads. */
export async function findPendingMigrations(
  client: Client,
  migrations: readonly Migration[]
): Promise<Migration[]> {
  const record = await client.execute("SELECT 1 FROM sqlite_master WHERE name = 'd1_migrations'")
  if (record.rows.length === 0) return [...migrations]
  const { rows } = await client.execute('SELECT name FROM d1_migrations')
  const applied = new Set(rows.map((row) => row.name))
  return migrations.filter(({ name }) => !applied.has(name))
}

/** Runs one migration and records it, in one transaction: if it fails, nothing changes. */
export async function applyMigration(client: Client, { name, sql }: Migration): Promise<void> {
  const transaction = await client.transaction('write')
  try {
    await transaction.execute(CREATE_RECORD)
    await transaction.executeMultiple(sql)
    await transaction.execute({ sql: 'INSERT INTO d1_migrations (name) VALUES (?)', args: [name] })
    await transaction.commit()
  } finally {
    // Undoes everything if it wasn't committed.
    transaction.close()
  }
}
