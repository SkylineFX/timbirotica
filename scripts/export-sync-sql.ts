/**
 * Incremental sync exporter for production D1.
 *
 * Unlike export-seed-sql.ts (a one-off seed with plain INSERTs that fails on an
 * already-populated database), this emits idempotent UPSERTs so it can be run
 * after every catalog update:
 *
 *   - categories, brands: new rows are inserted, existing rows untouched
 *   - counties, cities: skipped by default (already seeded, static); pass
 *       `--include-localities` if you ever need to re-sync them
 *   - products: new rows are inserted; existing rows (matched by id, and only
 *       with the same slug) get price, stock, and sku overwritten with local
 *       values, admin edits included, and images filled in only when
 *       production has none. Name, slug, description, etc. are left alone.
 *
 * It exports nothing when a local price is 0 or less or has parts of a ban.
 * When an id belongs to another product in production, applying the file fails
 * with "NOT NULL constraint failed: products.price" and changes nothing
 * (scripts/lib/syncSql.ts).
 *
 * Image paths (`/uploads/...`) are rewritten to absolute CDN URLs (R2 via cdn.timbirotica.ro).
 * Upload new images to R2 BEFORE applying this file, or new products will show broken images.
 *
 * Users / orders / carts / favorites / tokens are never touched.
 *
 * Usage (from the project root; every step against production needs the
 * owner's OK, and scripts/data/README.md has them all):
 *   npx tsx scripts/export-sync-sql.ts
 *   npx wrangler@4.164.0 d1 time-travel info timbirotica-prod      # save the bookmark
 *   npx wrangler@4.164.0 d1 execute timbirotica-prod --remote --file=sync.sql
 */
import { createClient } from '@libsql/client'
import { rm, writeFile } from 'node:fs/promises'
import { refuseUnknownOptions } from './lib/options'
import { buildSyncStatements } from './lib/syncSql'

const OUT_FILE = 'sync.sql'
refuseUnknownOptions(['--include-localities'])

const client = createClient({ url: 'file:.data/db/sqlite.db' })

async function main() {
  // Remove the last export first: when this one stops, an old file with old
  // prices must not be left behind to be applied by mistake.
  await rm(OUT_FILE, { force: true })

  const { statements, counts } = await buildSyncStatements(client, {
    includeLocalities: process.argv.includes('--include-localities')
  })

  // No BEGIN/COMMIT or PRAGMA: D1 wraps file execution in its own transaction and
  // rejects explicit transaction statements.
  await writeFile(OUT_FILE, statements.map((statement) => `${statement};\n`).join(''))

  console.log(`Wrote ${OUT_FILE} (upserts)`)
  for (const [table, count] of Object.entries(counts)) console.log(`  ${table}: ${count}`)
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
  .finally(() => client.close())
