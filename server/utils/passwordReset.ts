import { randomBytes, createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { localizePath } from '~~/shared/utils/pagePaths'

/** Minimum time between two password emails for the same account, in seconds. */
export const PASSWORD_EMAIL_INTERVAL = 60

/**
 * Seconds until another password email can be sent to an account whose current
 * reset link was created at `linkCreatedAt` (Unix seconds), or 0 when it can be
 * sent now.
 */
export function secondsUntilPasswordEmail(
  linkCreatedAt: number | undefined,
  now = Math.floor(Date.now() / 1000)
): number {
  if (linkCreatedAt === undefined) return 0
  return Math.max(0, PASSWORD_EMAIL_INTERVAL - (now - linkCreatedAt))
}

/** The same for an account, from its saved reset link. */
export async function passwordEmailWait(userId: number): Promise<number> {
  const link = await useDrizzle().query.passwordResetTokens.findFirst({
    where: eq(tables.passwordResetTokens.userId, userId),
    columns: { createdAt: true }
  })
  return secondsUntilPasswordEmail(link?.createdAt)
}

/**
 * Replace the account's reset token with a new one (valid for 1 hour) and
 * email the link. Used by "Am uitat parola" and by "Seteaza o parola" for
 * accounts that sign in only with Google.
 *
 * Callers check `passwordEmailWait` first: a new link replaces the one in an
 * email that may still be on its way. When the email can't be sent, its link is
 * deleted, so the person can ask again at once instead of waiting for an email
 * that never comes.
 */
export async function issuePasswordReset(
  event: H3Event,
  user: { id: number; email: string; firstName: string }
) {
  const db = useDrizzle()
  const rawToken = randomBytes(32).toString('hex')
  const tokenHash = createHash('sha256').update(rawToken).digest('hex')
  const now = Math.floor(Date.now() / 1000)

  // One active token per account: the old one is deleted in the same batch.
  await db.batch([
    db.delete(tables.passwordResetTokens).where(eq(tables.passwordResetTokens.userId, user.id)),
    db
      .insert(tables.passwordResetTokens)
      .values({ userId: user.id, tokenHash, expiresAt: now + 3600, createdAt: now })
  ])

  const resetLink = `${siteOrigin(event)}${localizePath('/user/reset-password')}?token=${rawToken}`
  try {
    await sendPasswordReset({ email: user.email, firstName: user.firstName, resetLink })
  } catch (e) {
    await db
      .delete(tables.passwordResetTokens)
      .where(eq(tables.passwordResetTokens.tokenHash, tokenHash))
      .catch((cleanupError) => console.error('Failed to delete an unsent reset link', cleanupError))
    throw e
  }
}
