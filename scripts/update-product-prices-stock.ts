import { drizzle } from 'drizzle-orm/libsql'
import { createClient } from '@libsql/client'
import * as schema from '../server/db/schema'
import { eq } from 'drizzle-orm'
import { readFile, writeFile } from 'fs/promises'
import { existsSync, readdirSync, statSync } from 'fs'
import { basename, join, resolve } from 'path'
import type { BatchItem } from 'drizzle-orm/batch'
import { backupDatabase } from './lib/backup'
import {
  coverage,
  planCatalogUpdate,
  priceChange,
  reasonsToStop,
  UPDATE_LIMITS,
  type CatalogPlan
} from './lib/catalogPlan'
import { SHOP_PRICE_PERCENT, type CrawlEntry } from './lib/crawl'

// --dry-run: show the report, save nothing.
// --force: save although the update is over a limit. Only after the owner has
// seen the report and agreed.
const dryRun = process.argv.includes('--dry-run')
const force = process.argv.includes('--force')
const unknownOptions = process.argv
  .slice(2)
  .filter((arg) => arg.startsWith('--') && arg !== '--dry-run' && arg !== '--force')
if (unknownOptions.length > 0) {
  console.error(`Unknown option: ${unknownOptions.join(', ')} (known: --dry-run, --force)`)
  process.exit(1)
}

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

const percent = (share: number) => `${share > 0 ? '+' : ''}${(share * 100).toFixed(1)}%`

function printList(title: string, lines: string[], max = 50) {
  if (lines.length === 0) return
  console.log(`\n${title}: ${lines.length}`)
  for (const line of lines.slice(0, max)) console.log(`  - ${line}`)
  if (lines.length > max) console.log(`  ... and ${lines.length - max} more`)
}

function printReport(plan: CatalogPlan, crawlSize: number) {
  const { stats } = plan
  console.log('---')
  console.log(
    `${dryRun ? '[DRY RUN] ' : ''}Report (shop price = crawl price x ${SHOP_PRICE_PERCENT}%):`
  )
  console.log(`  Entries in the crawl:      ${crawlSize}`)
  console.log(
    `  Products found:            ${stats.found} of ${stats.products} (${(coverage(plan) * 100).toFixed(1)}%; SKU: ${stats.matchedBy.sku}, URL: ${stats.matchedBy.url}, name: ${stats.matchedBy.name})`
  )
  console.log(`  New products:              ${plan.unmatched.length}`)
  console.log(
    `  Price changes:             ${stats.priceChanges} (middle change of all prices: ${percent(stats.medianPriceChange)}, over ${UPDATE_LIMITS.bigPriceChange * 100}%: ${stats.bigPriceChanges})`
  )
  console.log(
    `  Availability changes:      ${stats.stockChanges} (${plan.missing.length} of them missing from the crawl)`
  )
  console.log(`  SKU changes:               ${stats.skuChanges}`)
  console.log(`  Products not in the crawl: ${stats.notFound}`)
  if (coverage(plan) < UPDATE_LIMITS.minCoverage && stats.notFound > 0) {
    console.log('  They stay as they are: the crawl found too few products, even with --force.')
  }

  const priceUpdates = plan.updates
    .flatMap(({ product, changes }) =>
      changes.price === undefined
        ? []
        : [{ product, price: changes.price, change: priceChange(product.price, changes.price) }]
    )
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
  printList(
    'Price changes, biggest first',
    priceUpdates.map(
      ({ product, price, change }) =>
        `${percent(change)}: ${product.price} -> ${price} "${product.name}" (${product.sku})`
    ),
    20
  )
  printList(
    'Missing from the crawl, become unavailable',
    plan.missing.map((product) => `"${product.name}" (${product.sku})`),
    Number.POSITIVE_INFINITY
  )
  printList(
    'Not changed, the URL matches a SKU but the names differ',
    plan.doubtful.map(({ entry, product }) => `crawl "${entry.name}", shop "${product.name}"`)
  )
  printList(
    'Conflicts',
    plan.conflicts.map(({ product, reason }) => `"${product.name}" (${product.sku}): ${reason}`)
  )
  printList(
    'Price missing or invalid, the old one stays',
    plan.invalidPrices.map(({ product, value }) => `${JSON.stringify(value)} "${product.name}"`)
  )
  printList(
    'Unknown availability, the old one stays',
    plan.unknownStatuses.map(({ product, status }) => `"${status}" "${product.name}"`)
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

  const reasons = reasonsToStop(plan)
  if (reasons.length > 0) {
    console.warn('\nOver the limits:')
    for (const reason of reasons) console.warn(`  - ${reason}`)
    if (!force) {
      console.warn(
        '\nSTOPPED: nothing was saved. Check the report above, and the crawl if it looks'
      )
      console.warn("wrong. Run again with --force only with the owner's approval.")
      process.exitCode = 2
      return
    }
    console.warn('\nGoing on because of --force.')
  }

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
