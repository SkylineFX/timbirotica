import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'

/**
 * Saves a product to a user's favorites and returns the row's id, also when
 * it was already there.
 *
 * It is one statement, so two requests at the same moment (two tabs) save the
 * product once and get the same id. It needs the unique index on user and
 * product. SQLite returns no id when a conflict does nothing, so the conflict
 * sets the user to the one the row already has. The date saved first stays.
 */
export async function saveFavorite(
  db: LibSQLDatabase<typeof schema>,
  { userId, productId }: { userId: number; productId: number }
): Promise<number> {
  const { favorites } = schema
  const { id } = await db
    .insert(favorites)
    .values({ userId, productId, createdAt: new Date() })
    .onConflictDoUpdate({ target: [favorites.userId, favorites.productId], set: { userId } })
    .returning({ id: favorites.id })
    .get()
  return id
}
