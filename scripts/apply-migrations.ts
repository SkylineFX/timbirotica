/**
 * Applies the new files in server/db/migrations to the local database, one
 * transaction per file. It stops at the first one that fails. When there is
 * something to apply, it first copies the database to `.data/db/backups`.
 * Staging and production get the same files through `wrangler d1 migrations`
 * (see README.md).
 *
 * Usage (from the project root):
 *   npm run db:migrate
 */
import { mkdir } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { backupDatabase } from './lib/backup'
import { applyMigration, findPendingMigrations, readMigrations } from './lib/migrations'
import { refuseUnknownOptions } from './lib/options'

refuseUnknownOptions([])

await mkdir('.data/db', { recursive: true })
const client = createClient({ url: 'file:.data/db/sqlite.db' })

const pending = await findPendingMigrations(client, await readMigrations())
if (pending.length === 0) {
  console.log('The local database is up to date.')
} else {
  console.log(`Backup: ${await backupDatabase(client)}`)
  for (const migration of pending) {
    console.log(`Applying ${migration.name}`)
    await applyMigration(client, migration)
  }
}
client.close()
