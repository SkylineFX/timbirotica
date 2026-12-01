import type { Client, Row } from '@libsql/client'
import { isWholeBani } from '../../shared/utils/money'

const CDN_BASE = 'https://cdn.timbirotica.ro'

// Parents before children, so foreign keys always exist.
const TABLES = ['categories', 'brands', 'products'] as const
const TABLES_WITH_LOCALITIES = ['categories', 'brands', 'counties', 'cities', 'products'] as const

// Columns whose `/uploads/...` values must become absolute CDN URLs.
const IMAGE_COLUMNS: Record<string, string[]> = {
  categories: ['image'],
  brands: ['image'],
  products: ['images']
}

// categories self-references parent_id, so parents (lower id) must be inserted first.
const ORDER_BY: Record<string, string> = {
  categories: 'ORDER BY id',
  products: 'ORDER BY id'
}

// Rows are matched by id. For a product, the slug must be the same too: it is
// unique and no catalog step changes it. If the local database is ever rebuilt
// with other ids, the price becomes NULL, which the NOT NULL column refuses,
// and D1 rolls the whole file back. No price can reach another product, and a
// new product can't be lost behind an id that is already taken.
const ON_CONFLICT: Record<string, string> = {
  products: `ON CONFLICT("id") DO UPDATE SET
    "price" = CASE WHEN "products"."slug" = excluded."slug" THEN excluded."price" END,
    "stock" = excluded."stock",
    "sku" = excluded."sku",
    "images" = CASE WHEN "products"."images" IS NULL OR "products"."images" = '[]'
                    THEN excluded."images" ELSE "products"."images" END`
}
const DEFAULT_ON_CONFLICT = 'ON CONFLICT("id") DO NOTHING'

function sqlValue(v: unknown): string {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL'
  if (typeof v === 'bigint') return v.toString()
  if (v instanceof Uint8Array) {
    let hex = ''
    for (const b of v) hex += b.toString(16).padStart(2, '0')
    return `X'${hex}'`
  }
  return `'${String(v).replace(/'/g, "''")}'`
}

// Only rewrite relative paths; leave values that are already absolute CDN URLs alone.
const rewriteImages = (val: string): string =>
  val.replace(/(^|[^a-zA-Z0-9.:])\/uploads\//g, `$1${CDN_BASE}/uploads/`)

/** Throws when a price must not reach production: 0 or less, or with parts of a ban. */
function refuseBadPrices(rows: readonly Row[]): void {
  const bad = rows.filter(({ price }) => {
    return typeof price !== 'number' || !(price > 0) || !isWholeBani(price)
  })
  if (bad.length > 0) {
    const examples = bad.slice(0, 10).map(({ id, name, price }) => `  ${id} "${name}": ${price}`)
    throw new Error(
      `${bad.length} products have an invalid price, so nothing was exported:\n${examples.join('\n')}`
    )
  }
}

/**
 * Build the statements that bring production's catalog up to date from the
 * local database, one per row and without the final semicolon. They give the
 * same result when applied again. Users, orders, carts, favorites and tokens
 * are never touched.
 */
export async function buildSyncStatements(
  client: Client,
  { includeLocalities = false } = {}
): Promise<{ statements: string[]; counts: Record<string, number> }> {
  const statements: string[] = []
  const counts: Record<string, number> = {}
  for (const table of includeLocalities ? TABLES_WITH_LOCALITIES : TABLES) {
    const info = await client.execute(`PRAGMA table_info("${table}")`)
    const cols = info.rows.map((r) => String(r.name))
    if (cols.length === 0) throw new Error(`Table "${table}" not found in the local database.`)

    const imgCols = new Set(IMAGE_COLUMNS[table] ?? [])
    const colList = cols.map((c) => `"${c}"`).join(', ')
    const conflict = (ON_CONFLICT[table] ?? DEFAULT_ON_CONFLICT).replace(/\s+/g, ' ')

    const res = await client.execute(`SELECT * FROM "${table}" ${ORDER_BY[table] ?? ''}`.trim())
    // The rows that are exported, so a change made meanwhile can't get past the check.
    if (table === 'products') refuseBadPrices(res.rows)
    for (const row of res.rows) {
      const vals = cols.map((c) => {
        let v = (row as Record<string, unknown>)[c]
        if (imgCols.has(c) && typeof v === 'string' && v) v = rewriteImages(v)
        return sqlValue(v)
      })
      statements.push(`INSERT INTO "${table}" (${colList}) VALUES (${vals.join(', ')}) ${conflict}`)
    }
    counts[table] = res.rows.length
  }
  return { statements, counts }
}
