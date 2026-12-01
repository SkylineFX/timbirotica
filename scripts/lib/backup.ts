import { mkdir, readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import type { Client } from '@libsql/client'

const BACKUP_NAME = /^catalog-\d{8}-\d{6}-\d{3}\.sqlite$/

/**
 * Copy the local database to `directory` before a catalog script changes it,
 * and keep only the newest `keep` copies made by this function, the new one
 * always among them. Returns its path, or throws, so the script stops instead
 * of going on without a copy.
 *
 * VACUUM INTO makes one consistent file, even while the dev server has the
 * database open. The copy also holds the local accounts: never upload it to
 * cdn.timbirotica.ro, which is public.
 */
export async function backupDatabase(
  client: Client,
  { directory = '.data/db/backups', keep = 10, now = new Date() } = {}
): Promise<string> {
  await mkdir(directory, { recursive: true, mode: 0o700 })
  // 2026-12-01T09:30:15.123Z -> 20261201-093015-123 (UTC)
  const stamp = now.toISOString().replace(/[-:Z]/g, '').replace(/[T.]/g, '-')
  const name = `catalog-${stamp}.sqlite`
  const path = join(directory, name)
  await client.execute({ sql: 'VACUUM INTO ?', args: [path] })

  // The names sort by date, but if the clock went back, the new one can sort
  // first: it's never one of those deleted. Other files are left alone.
  const older = (await readdir(directory))
    .filter((file) => BACKUP_NAME.test(file) && file !== name)
    .sort()
  for (const old of older.slice(0, Math.max(0, older.length - (keep - 1)))) {
    await unlink(join(directory, old))
  }
  return path
}
