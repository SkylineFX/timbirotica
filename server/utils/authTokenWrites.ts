import { and, eq, exists, sql } from 'drizzle-orm'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'

type Db = LibSQLDatabase<typeof schema>

/** Keeps the first confirmation time of an account that is already confirmed. */
const confirmedSince = (now: Date) =>
  sql`coalesce(${schema.users.emailVerifiedAt}, ${Math.floor(now.getTime() / 1000)})`

/**
 * Build the writes that use a password reset link, to run in one
 * `db.batch(...)` call: save the new password, mark the email as confirmed
 * (the link was sent to that address, so whoever used it can read its mail)
 * and delete the account's reset and confirmation links.
 *
 * Every write runs only while the reset link still exists, so the link's own
 * row is deleted last. When the same link is submitted twice at once, both
 * requests find it, but their batches run one after the other: the second one
 * changes nothing, and its first result has no rows. The same happens when a
 * new link replaced this one meanwhile, and the new link keeps working.
 */
export function buildPasswordResetWrites(
  db: Db,
  {
    userId,
    tokenId,
    passwordHash,
    now
  }: { userId: number; tokenId: number; passwordHash: string; now: Date }
) {
  const linkStillExists = exists(
    db
      .select({ id: schema.passwordResetTokens.id })
      .from(schema.passwordResetTokens)
      .where(
        and(
          eq(schema.passwordResetTokens.id, tokenId),
          eq(schema.passwordResetTokens.userId, userId)
        )
      )
  )

  return [
    db
      .update(schema.users)
      .set({ password: passwordHash, emailVerifiedAt: confirmedSince(now) })
      .where(and(eq(schema.users.id, userId), linkStillExists))
      .returning({ id: schema.users.id }),
    db
      .delete(schema.emailVerificationTokens)
      .where(and(eq(schema.emailVerificationTokens.userId, userId), linkStillExists)),
    db
      .delete(schema.passwordResetTokens)
      .where(and(eq(schema.passwordResetTokens.userId, userId), linkStillExists))
  ] as const
}

/**
 * Build the writes that use an email confirmation link, to run in one
 * `db.batch(...)` call: mark the email as confirmed and delete the account's
 * confirmation links.
 */
export function buildEmailConfirmationWrites(
  db: Db,
  { userId, now }: { userId: number; now: Date }
) {
  return [
    db
      .update(schema.users)
      .set({ emailVerifiedAt: confirmedSince(now) })
      .where(eq(schema.users.id, userId)),
    db
      .delete(schema.emailVerificationTokens)
      .where(eq(schema.emailVerificationTokens.userId, userId))
  ] as const
}
