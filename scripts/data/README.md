# Catalog Data & Scrape Pipeline

All catalog scrape files live directly in this directory with a standardized prefix and date (`YYYY-MM-DD.json`).

## Naming Standard

| Step       | Prefix      | Example                    | Description                                                         |
| ---------- | ----------- | -------------------------- | ------------------------------------------------------------------- |
| **Step 1** | `listings_` | `listings_YYYY-MM-DD.json` | Broad catalog crawl from Spider 1 (prices & stock for all products) |
| **Step 2** | `new_`      | `new_YYYY-MM-DD.json`      | Unmatched products automatically exported for Spider 2              |
| **Step 3** | `details_`  | `details_YYYY-MM-DD.json`  | Enriched products with full descriptions from Spider 2              |

All `.json` files in this folder are gitignored to keep the repository lightweight.

---

## The Workflow

### Step 1: Broad Crawl (Spider 1)

Run your catalog crawl in your Scrapy project, outputting to:
`scripts/data/listings_YYYY-MM-DD.json`

### Step 2: Update Prices & Auto-Export New Products

Run from the project root, the preview first:

```bash
npx tsx scripts/update-product-prices-stock.ts --dry-run   # shows the report, saves nothing
npx tsx scripts/update-product-prices-stock.ts
```

- **Auto-detects** the newest `listings_*.json` file.
- **The shop sells at 97% of the crawled price**, rounded to the ban. The setting is `SHOP_PRICE_PERCENT` in `scripts/lib/crawl.ts`, and Step 4 uses it too. A price that isn't clearly above 0 (empty, `"0"`, `"12,50"`, `"1.234"`) is listed, and the old price stays.
- **Updates prices and availability** in `.data/db/sqlite.db`, in one transaction, after a backup (see below). Products missing from a crawl that finds at least 90% of the shop's products become unavailable and are listed. A later crawl that finds them in stock brings them back. If the crawl finds fewer, missing products stay as they are, even with `--force`.
- **Leaves alone and lists** what it can't be sure of, so the order of the crawl never changes the result: a code or name that fits several products, a URL that ends with a SKU when the names share less than half their words, entries that disagree about a product (such as one page crawled twice with two prices), a SKU that two products have or want, and unknown statuses. Products an unclear entry could be aren't treated as missing.
- **Stops before saving anything** (exit code 2) when the update looks wrong. The limits are `UPDATE_LIMITS` in `scripts/lib/catalogPlan.ts`:

  | Stops when                                               | Catches                                             |
  | -------------------------------------------------------- | --------------------------------------------------- |
  | the middle (median) price change is over 2%, up or down  | a shift of most prices, such as losing the 97% rule |
  | over 1% of the products change price by more than 30%    | broken prices                                       |
  | over 10% of the products become available or unavailable | broken availability                                 |
  | the crawl finds fewer than 90% of the products           | an incomplete crawl                                 |

  Check the report, and the crawl if it looks wrong. If the owner approves the changes, run it again with `--force`. Changing `SHOP_PRICE_PERCENT` moves every price, but stops the next update only when prices move by more than 2%: 97 to 96 is about 1%, and goes through.

- **Automatically exports** all unmatched products to `scripts/data/new_YYYY-MM-DD.json`.

### Step 3: Scrape Descriptions for New Products (Spider 2)

In your Scrapy project, run Spider 2 pointing at the generated `new_` file, outputting to `details_`:

```bash
scrapy crawl product_details -a input_file=/path/to/nuxtpage/scripts/data/new_YYYY-MM-DD.json -O /path/to/nuxtpage/scripts/data/details_YYYY-MM-DD.json
```

### Step 4: Import New Products & Sync Images into Database

Place any downloaded product images directory into `public/uploads/products_YYYY-MM-DD/`, then run:

```bash
npx tsx scripts/import-new-products.ts --dry-run   # shows the summary, saves nothing
npx tsx scripts/import-new-products.ts
```

- **Auto-detects** the newest `details_*.json` file.
- **Auto-moves** any staged images from `public/uploads/products_*` into `public/uploads/products/` (preserving higher-resolution existing files) and cleans up the empty staging folder.
- Inserts new products (or backfills `images` onto existing products with `images = null`) into `.data/db/sqlite.db` using local `/uploads/products/...` paths.
- New products get 97% of the crawled price, as in Step 2. **Leaves out products without a price above 0** and lists them at the end.
- **Leaves out products without a matching category** and lists them at the end. Add or rename the category in the database, then run the script again: it adds those products with their images, which are already in `public/uploads/products/`.

### Step 5: Update Production

Every step that changes production needs the owner's OK.

1. Upload the new images to R2 (`cdn.timbirotica.ro`).
2. Write `sync.sql`. It includes every local product, and it replaces prices and availability edited in the admin page:

   ```bash
   npx tsx scripts/export-sync-sql.ts
   ```

   It stops without a file if any local price is invalid. It deletes the last `sync.sql` first, so an old one can't be applied by mistake.

3. Save the Time Travel bookmark this prints:

   ```bash
   npx wrangler@4.164.0 d1 time-travel info timbirotica-prod
   ```

   If the next step puts wrong data in production, this command goes back to that bookmark. **It replaces the whole database and loses every order, account and cart saved since then**, so it's the last resort. When only prices or availability are wrong, fix them in the local database and repeat this step from the beginning instead. The restore prints another bookmark, which undoes it. Save that one too.

   ```bash
   npx wrangler@4.164.0 d1 time-travel restore timbirotica-prod --bookmark=<saved bookmark>
   ```

4. Apply the file:

   ```bash
   npx wrangler@4.164.0 d1 execute timbirotica-prod --remote --file=sync.sql
   ```

   Products must have the same id and slug locally and in production. `NOT NULL constraint failed: products.price` or `UNIQUE constraint failed: products.slug` means they don't, and D1 rolls the whole file back. Don't edit the file to get past the error: the local database doesn't match production. Find out why first.

### Backups

Steps 2 and 4 copy the local database to `.data/db/backups/` before they save anything, and keep the newest 10 copies. To go back to one, stop the dev server, delete `.data/db/sqlite.db-wal` and `.data/db/sqlite.db-shm` if they exist (with the old database's changes, they can damage the copy), and put the copy in place of `.data/db/sqlite.db`. This replaces the whole local database: it also removes local accounts, carts, orders and admin edits made after the copy. Step 4 moves and replaces images before its copy, and going back doesn't undo that. **Never upload these files to `cdn.timbirotica.ro`:** that storage is public, and they contain the local accounts. A copy on the same disk doesn't protect against losing the disk. The catalog can be rebuilt from production, which also keeps its own history (D1 Time Travel).

### Search index

Product search uses `products_fts`, an FTS5 index over product names and SKUs. Triggers on `products` keep it up to date, so the steps above and `sync.sql` need nothing extra. Run `npm run db:fts` once on a new checkout, and again after `npm run db:push` changes the `products` table (rebuilding a table drops its triggers). Staging and production get the same `scripts/search-fts.sql` through `wrangler d1 execute`; see the header of that file.
