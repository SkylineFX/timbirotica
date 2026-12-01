import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  // Tables that are not in schema.ts, so drizzle-kit leaves them alone: the
  // records of applied migrations (d1_migrations, and NuxtHub's unused
  // _hub_migrations), and the product search index from scripts/search-fts.sql
  // (products_fts and its products_fts_* tables). Schema changes go through
  // `npm run db:generate` and `npm run db:migrate`, never `drizzle-kit push`.
  tablesFilter: ['!d1_migrations', '!_hub_migrations', '!products_fts*'],
  dbCredentials: {
    url: 'file:.data/db/sqlite.db'
  }
})
