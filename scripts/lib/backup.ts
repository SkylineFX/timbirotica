import { mkdir, readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import type { Client } from '@libsql/client'

const BACKUP_NAME = /^catalog-\d{8}-\d{6}-\d{3}\.sqlite$/

/**
 * Copy the local database to `directory` before a catalog script changes it,
 * and keep only the newest `keep` copies made by this function. Returns the
 * copy's path, or throws, so the script stops instead of going on without one.
 *
 * VACUUM INTO makes one consistent file, even while the dev server has the
 * database open. The copy also holds the local accounts: never upload it to
 * cdn.timbirotica.ro, which is public.
 */
export async function backupDatabase(
  client: Client,
  { directory = '.data/db/backups', keep = 10, now = new Date() } = {}
): Promise<string> {
  await mkdir(directory, { recursive: true })
  // 2026-12-01T09:30:15.123Z -> 20261201-093015-123 (UTC)
  const stamp = now.toISOString().replace(/[-:Z]/g, '').replace(/[T.]/g, '-')
  const path = join(directory, `catalog-${stamp}.sqlite`)
  await client.execute({ sql: 'VACUUM INTO ?', args: [path] })

  // The names sort by date. Anything else in the folder is left alone.
  const copies = (await readdir(directory)).filter((name) => BACKUP_NAME.test(name)).sort()
  for (const old of copies.slice(0, Math.max(0, copies.length - keep))) {
    await unlink(join(directory, old))
  }
  return path
}
