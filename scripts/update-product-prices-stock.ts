import { drizzle } from 'drizzle-orm/libsql'
import { createClient } from '@libsql/client'
import * as schema from '../server/db/schema'
import { eq } from 'drizzle-orm'
import { readFile, writeFile } from 'fs/promises'
import { existsSync, readdirSync, statSync } from 'fs'
import { basename, join, resolve } from 'path'
import type { BatchItem } from 'drizzle-orm/batch'
import { backupDatabase } from './lib/backup'
import { planCatalogUpdate, type CatalogPlan } from './lib/catalogPlan'
import { SHOP_PRICE_PERCENT, type CrawlEntry } from './lib/crawl'
import { refuseUnknownOptions } from './lib/options'

// --dry-run lists every change and saves nothing. Run it first every time: the
// script has no limits, so checking that list is what catches a broken crawl.
const dryRun = process.argv.includes('--dry-run')
refuseUnknownOptions(['--dry-run'])

function resolveInputPath(): string {
  const fileArg = process.argv.slice(2).find((arg) => !arg.startsWith('--'))
  if (fileArg) {
    if (existsSync(fileArg)) return resolve(fileArg)
    const inDataDir = join(process.cwd(), 'scripts', 'data', fileArg)
    if (existsSync(inDataDir)) return inDataDir
    throw new Error(
      `File not found: "${fileArg}" (checked "${resolve(fileArg)}" and "${inDataDir}")`
    )
  }

  // 1. Auto-pick newest listings_*.json in scripts/data/
  const dataDir = join(process.cwd(), 'scripts', 'data')
  if (existsSync(dataDir)) {
    const listingsFiles = readdirSync(dataDir)
      .filter((f) => f.startsWith('listings_') && f.endsWith('.json'))
      .map((f) => ({ name: f, path: join(dataDir, f), mtime: statSync(join(dataDir, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)

    if (listingsFiles.length > 0) {
      return listingsFiles[0]!.path
    }

    // Fallback: any .json file in scripts/data that is not new_ or details_
    const otherFiles = readdirSync(dataDir)
      .filter((f) => f.endsWith('.json') && !f.startsWith('new_') && !f.startsWith('details_'))
      .map((f) => ({ name: f, path: join(dataDir, f), mtime: statSync(join(dataDir, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)

    if (otherFiles.length > 0) {
      return otherFiles[0]!.path
    }
  }

  throw new Error('No crawl files found in scripts/data/ (expected listings_YYYY-MM-DD.json)')
}

const client = createClient({ url: 'file:.data/db/sqlite.db' })
const db = drizzle(client, { schema })

function printList(title: string, lines: string[]) {
  if (lines.length === 0) return
  console.log(`\n${title}: ${lines.length}`)
  for (const line of lines) console.log(`  - ${line}`)
}

/** Everything the update would change and everything it leaves alone, in full. */
function printReport(plan: CatalogPlan, crawlSize: number) {
  const { stats } = plan
  const label = (product: { name: string; sku: string | null }) =>
    `"${product.name}" (${product.sku})`
  const availability = (stock: number) => (stock > 0 ? 'available' : 'unavailable')

  console.log('---')
  console.log(
    `${dryRun ? '[DRY RUN] ' : ''}Report (shop price = crawl price x ${SHOP_PRICE_PERCENT}%):`
  )
  console.log(`  Entries in the crawl:      ${crawlSize}`)
  console.log(
    `  Products found:            ${stats.found} of ${stats.products} (SKU: ${stats.matchedBy.sku}, URL: ${stats.matchedBy.url}, name: ${stats.matchedBy.name})`
  )
  console.log(`  Products not in the crawl: ${stats.notFound}`)
  console.log(`  New products:              ${plan.unmatched.length}`)
  console.log(`  Price changes:             ${stats.priceChanges}`)
  console.log(
    `  Availability changes:      ${stats.stockChanges} (${plan.missing.length} of them missing from the crawl)`
  )
  console.log(`  SKU changes:               ${stats.skuChanges}`)

  // Biggest first. The percentage is only there to read.
  const prices = plan.updates
    .flatMap(({ product, changes }) =>
      changes.price === undefined
        ? []
        : [{ product, price: changes.price, percent: (changes.price / product.price - 1) * 100 }]
    )
    .sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))
  printList(
    'Price changes',
    prices.map(
      ({ product, price, percent }) =>
        `${percent > 0 ? '+' : ''}${percent.toFixed(1)}%: ${product.price} -> ${price} ${label(product)}`
    )
  )
  printList('Missing from the crawl, become unavailable', plan.missing.map(label))
  const missing = new Set(plan.missing)
  printList(
    'Other availability changes',
    plan.updates.flatMap(({ product, changes }) =>
      changes.stock === undefined || missing.has(product)
        ? []
        : [`${availability(product.stock)} -> ${availability(changes.stock)}: ${label(product)}`]
    )
  )
  printList(
    'SKU changes',
    plan.updates.flatMap(({ product, changes }) =>
      changes.sku === undefined ? [] : [`${product.sku} -> ${changes.sku} "${product.name}"`]
    )
  )
  printList(
    'Unclear matches, not used',
    plan.unclear.map(
      ({ entry, couldBe, reason }) =>
        `crawl "${entry.name}", shop ${couldBe.map(label).join(', ')}: ${reason}`
    )
  )
  printList(
    'The crawl disagrees with itself, nothing changed there',
    plan.conflicts.map(({ product, reason }) => `${label(product)}: ${reason}`)
  )
  printList(
    'Price missing or invalid, the old one stays',
    plan.invalidPrices.map(({ product, value }) => `${value} ${label(product)}`)
  )
  printList(
    'Unknown availability, the old one stays',
    plan.unknownStatuses.map(({ product, status }) => `"${status}" ${label(product)}`)
  )
}

async function main() {
  const jsonPath = resolveInputPath()
  console.log(`${dryRun ? '[DRY RUN] ' : ''}Reading ${jsonPath}...`)
  const crawl: CrawlEntry[] = JSON.parse(await readFile(jsonPath, 'utf-8'))

  const products = await db.query.products.findMany({
    columns: { id: true, name: true, sku: true, price: true, stock: true }
  })
  const plan = planCatalogUpdate(products, crawl)
  printReport(plan, crawl.length)

  // Unmatched products go to the second spider.
  const inputName = basename(jsonPath)
  const newProductsName = inputName.startsWith('listings_')
    ? inputName.replace(/^listings_/, 'new_')
    : `new_${inputName}`

  if (dryRun) {
    console.log('\n[DRY RUN] Nothing was saved.')
    return
  }

  const [first, ...rest]: BatchItem<'sqlite'>[] = plan.updates.map(({ product, changes }) =>
    db.update(schema.products).set(changes).where(eq(schema.products.id, product.id))
  )
  if (first) {
    console.log(`\nBacked up the database to ${await backupDatabase(client)}`)
    // One transaction: either every change is saved or none is.
    await db.batch([first, ...rest])
  }
  console.log(`${first ? '' : '\n'}Saved changes to ${plan.updates.length} products.`)

  if (plan.unmatched.length > 0) {
    const path = join(process.cwd(), 'scripts', 'data', newProductsName)
    await writeFile(path, JSON.stringify(plan.unmatched, null, 2))
    console.log(`Exported ${plan.unmatched.length} new products to scripts/data/${newProductsName}`)
  }
}

main()
  .catch((err) => {
    console.error('Fatal:', err)
    process.exit(1)
  })
  .finally(() => client.close())
