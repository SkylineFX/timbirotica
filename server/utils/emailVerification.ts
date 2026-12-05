import { randomBytes, createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { localizePath } from '~~/shared/utils/pagePaths'

export async function issueVerificationToken(
  event: H3Event,
  user: { id: number; email: string; firstName: string }
) {
  const db = useDrizzle()
  const rawToken = randomBytes(32).toString('hex')
  const tokenHash = createHash('sha256').update(rawToken).digest('hex')
  const now = Math.floor(Date.now() / 1000)

  // One active link per account: the old one is deleted in the same batch.
  await db.batch([
    db
      .delete(tables.emailVerificationTokens)
      .where(eq(tables.emailVerificationTokens.userId, user.id)),
    db
      .insert(tables.emailVerificationTokens)
      .values({ userId: user.id, tokenHash, expiresAt: now + 60 * 60 * 24, createdAt: now })
  ])

  const verifyLink = `${siteOrigin(event)}${localizePath('/user/verify-email')}?token=${rawToken}`

  await sendEmailVerification({ email: user.email, firstName: user.firstName, verifyLink })
}
