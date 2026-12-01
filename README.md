# Timbirotica

Online shop for office supplies.

Built with Nuxt 4 and Nuxt UI, deployed to Cloudflare Workers with a D1 database through NuxtHub and Drizzle ORM.

## Database changes

The tables are described in `server/db/schema.ts`. Every change to them is a numbered SQL file in `server/db/migrations`, and each database records the files that have run on it in its `d1_migrations` table.

1. Change `server/db/schema.ts`, then run `npm run db:generate -- --name <what_changes>`. Read the new SQL file and commit it together with its files in `meta`. Don't edit a file that has already run anywhere. A test fails when the files and `schema.ts` don't match.
2. Run `npm run db:migrate`. It copies the local database to `.data/db/backups`, then runs each new file in its own transaction. Don't use `drizzle-kit push`.
3. Apply the files to staging, and after checking them there, to production. Save a Time Travel bookmark before each one:

   ```bash
   npx wrangler@4.164.0 d1 time-travel info <database>
   npx wrangler@4.164.0 d1 migrations list <database> --remote -c server/db/d1-migrations.jsonc
   npx wrangler@4.164.0 d1 migrations apply <database> --remote -c server/db/d1-migrations.jsonc
   ```

   `<database>` is `timbirotica-staging` or `timbirotica-prod`. The first `list` or `apply` creates `d1_migrations`. Outside a terminal, `apply` doesn't ask for confirmation. If a file fails, it is rolled back and the ones before it stay. Nothing applies these files during a build or a deploy, so a change must be in production before the code that needs it is merged.

The product search index isn't part of these files. `npm run db:fts` creates it (see `scripts/search-fts.sql`).
