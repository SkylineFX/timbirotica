import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { createClient } from '@libsql/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupDatabase } from '~~/scripts/lib/backup'

let folder: string
let directory: string

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'catalog-backup-'))
  directory = join(folder, 'backups')
})
afterEach(() => rm(folder, { recursive: true, force: true }))

async function openDatabase() {
  const client = createClient({ url: `file:${join(folder, 'shop.sqlite')}` })
  await client.execute('create table if not exists products (id integer, price real)')
  await client.execute('insert into products values (1, 71.65)')
  return client
}

describe('backupDatabase', () => {
  it('makes a full copy that later changes do not reach', async () => {
    const client = await openDatabase()
    const path = await backupDatabase(client, {
      directory,
      now: new Date('2026-12-01T09:30:15.123Z')
    })
    await client.execute('update products set price = 0')
    client.close()

    expect(path).toBe(join(directory, 'catalog-20261201-093015-123.sqlite'))
    const copy = createClient({ url: `file:${path}` })
    expect((await copy.execute('select id, price from products')).rows).toMatchObject([
      { id: 1, price: 71.65 }
    ])
    copy.close()
  })

  it('keeps the newest copies, and leaves other files alone', async () => {
    const client = await openDatabase()
    const times = [1, 2, 3, 4].map((day) => new Date(Date.UTC(2026, 11, day)))
    await backupDatabase(client, { directory, now: times[0] })
    await writeFile(join(directory, 'sqlite.db.bak-mine'), 'mine')
    for (const now of times.slice(1)) await backupDatabase(client, { directory, keep: 2, now })
    client.close()

    expect((await readdir(directory)).sort()).toEqual([
      'catalog-20261203-000000-000.sqlite',
      'catalog-20261204-000000-000.sqlite',
      'sqlite.db.bak-mine'
    ])
  })

  it('never deletes the copy it just made, even if the clock went back', async () => {
    const client = await openDatabase()
    for (const day of [5, 6]) {
      const now = new Date(Date.UTC(2026, 11, day))
      await backupDatabase(client, { directory, keep: 2, now })
    }
    const now = new Date(Date.UTC(2026, 11, 1))
    const path = await backupDatabase(client, { directory, keep: 2, now })
    client.close()

    expect((await readdir(directory)).sort()).toEqual([
      basename(path),
      'catalog-20261206-000000-000.sqlite'
    ])
  })

  it('makes the folder private to this user', async () => {
    const client = await openDatabase()
    await backupDatabase(client, { directory })
    client.close()
    expect((await stat(directory)).mode & 0o777).toBe(0o700)
  })

  it('throws when the copy can’t be made, so the script stops', async () => {
    const client = await openDatabase()
    const now = new Date()
    await backupDatabase(client, { directory, now })
    // The same name again: VACUUM INTO refuses to overwrite a file.
    await expect(backupDatabase(client, { directory, now })).rejects.toThrow()
    client.close()
  })
})
