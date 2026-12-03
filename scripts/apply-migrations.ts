/**
 * Applies the new files in server/db/migrations to the local database, one
 * transaction per file. It stops at the first one that fails. When there is
 * something to apply, it first copies the database to `.data/db/backups`.
 *
 * Usage (from the project root):
 *   npm run db:migrate
 *
 * Changing the tables:
 * 1. Change server/db/schema.ts, then run
 *    `npm run db:generate -- --name <what_changes>`. Read the new SQL file and
 *    commit it with its files in `meta`. Don't edit a file that has already run
 *    anywhere. A test fails when the files and schema.ts don't match.
 * 2. Run `npm run db:migrate`. Don't use `drizzle-kit push`.
 * 3. Apply the files to staging, and after checking them there, to production.
 *    Before each one, save a Time Travel bookmark and count the rows that would
 *    break a new unique rule. `<database>` is timbirotica-staging or
 *    timbirotica-prod:
 *      npx wrangler@4.164.0 d1 time-travel info <database>
 *      npx wrangler@4.164.0 d1 migrations list <database> --remote -c server/db/d1-migrations.jsonc
 *      npx wrangler@4.164.0 d1 migrations apply <database> --remote -c server/db/d1-migrations.jsonc
 *    The first `list` or `apply` creates `d1_migrations`, where each database
 *    records the files that have run on it. Outside a terminal, `apply`
 *    doesn't ask for confirmation. If a file fails, it is rolled back and the
 *    ones before it stay (seen on a local D1, not yet on a remote one).
 *
 * Nothing applies these files during a build or a deploy, so a change must be
 * in production before the code that needs it is merged. Keep changes
 * additive: add the new table or column first, and drop or rename the old one
 * in a later change, once no code on master, and no Worker version you might
 * roll back to, reads or writes it. A new column must allow NULL or have a
 * default, because the live code doesn't write it yet. Then the live code and
 * a rolled-back Worker keep working.
 *
 * The product search index isn't part of these files: `npm run db:fts` creates
 * it locally, and scripts/search-fts.sql has the commands for staging and
 * production. Run it again after anything that recreates the products table.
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
