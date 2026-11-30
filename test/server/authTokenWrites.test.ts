import { describe, it, expect, beforeEach } from 'vitest'
import { eq } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import {
  buildEmailConfirmationWrites,
  buildPasswordResetWrites
} from '~~/server/utils/authTokenWrites'
import { createTestDb, type TestDb } from './testDb'

const USER_ID = 1
const OTHER_USER_ID = 2
const now = new Date('2026-12-01T10:00:00Z')
const earlier = new Date('2026-06-01T10:00:00Z')

let db: TestDb
let tokenId: number

const user = (id = USER_ID) => db.query.users.findFirst({ where: eq(schema.users.id, id) })
const resetLinks = () => db.select().from(schema.passwordResetTokens)
const confirmationLinks = () => db.select().from(schema.emailVerificationTokens)

beforeEach(async () => {
  db = await createTestDb()
  await db.insert(schema.users).values(
    [USER_ID, OTHER_USER_ID].map((id) => ({
      id,
      firstName: 'Test',
      email: `test${id}@example.com`,
      password: 'old-hash',
      createdAt: earlier
    }))
  )
  for (const userId of [USER_ID, OTHER_USER_ID]) {
    await db
      .insert(schema.passwordResetTokens)
      .values({ userId, tokenHash: `reset-${userId}`, expiresAt: 2, createdAt: 1 })
    await db
      .insert(schema.emailVerificationTokens)
      .values({ userId, tokenHash: `confirm-${userId}`, expiresAt: 2, createdAt: 1 })
  }
  tokenId = (await resetLinks()).find((link) => link.userId === USER_ID)!.id
})

const reset = (passwordHash: string, id = tokenId, userId = USER_ID) =>
  db.batch(buildPasswordResetWrites(db, { userId, tokenId: id, passwordHash, now }))

describe('buildPasswordResetWrites', () => {
  it('saves the password, confirms the email and deletes only this account’s links', async () => {
    const [saved] = await reset('new-hash')

    expect(saved).toEqual([{ id: USER_ID }])
    expect(await user()).toMatchObject({ password: 'new-hash', emailVerifiedAt: now })
    expect(await user(OTHER_USER_ID)).toMatchObject({
      password: 'old-hash',
      emailVerifiedAt: null
    })
    expect((await resetLinks()).map((link) => link.userId)).toEqual([OTHER_USER_ID])
    expect((await confirmationLinks()).map((link) => link.userId)).toEqual([OTHER_USER_ID])
  })

  it('keeps the first confirmation time', async () => {
    await db
      .update(schema.users)
      .set({ emailVerifiedAt: earlier })
      .where(eq(schema.users.id, USER_ID))
    await reset('new-hash')
    expect((await user())?.emailVerifiedAt).toEqual(earlier)
  })

  it('works once when the same link is submitted twice', async () => {
    const [first] = await reset('first-hash')
    const [second] = await reset('second-hash')

    expect(first).toHaveLength(1)
    expect(second).toHaveLength(0)
    expect((await user())?.password).toBe('first-hash')
  })

  it('keeps a newer link when the used one was replaced meanwhile', async () => {
    // While the new password is being hashed, a new link replaces this one.
    await db.delete(schema.passwordResetTokens).where(eq(schema.passwordResetTokens.id, tokenId))
    await db
      .insert(schema.passwordResetTokens)
      .values({ userId: USER_ID, tokenHash: 'newer-link', expiresAt: 2, createdAt: 1 })

    const [saved] = await reset('new-hash')

    expect(saved).toHaveLength(0)
    expect(await user()).toMatchObject({ password: 'old-hash', emailVerifiedAt: null })
    expect((await resetLinks()).map((link) => link.tokenHash)).toContain('newer-link')
    expect((await confirmationLinks()).map((link) => link.userId)).toContain(USER_ID)
  })

  it('saves nothing with another account’s link', async () => {
    const otherLink = (await resetLinks()).find((link) => link.userId === OTHER_USER_ID)!.id
    const [saved] = await reset('new-hash', otherLink)

    expect(saved).toHaveLength(0)
    expect((await user())?.password).toBe('old-hash')
  })

  it('changes nothing when one of the writes fails', async () => {
    const writes = buildPasswordResetWrites(db, {
      userId: USER_ID,
      tokenId,
      passwordHash: 'new-hash',
      now
    })
    // A duplicate email fails after the other writes have run.
    const failing = db
      .insert(schema.users)
      .values({ firstName: 'x', email: 'test1@example.com', password: 'x', createdAt: now })

    await expect(db.batch([...writes, failing])).rejects.toThrow()
    expect(await user()).toMatchObject({ password: 'old-hash', emailVerifiedAt: null })
    expect(await resetLinks()).toHaveLength(2)
    expect(await confirmationLinks()).toHaveLength(2)
  })
})

describe('buildEmailConfirmationWrites', () => {
  it('confirms the email and deletes only this account’s confirmation links', async () => {
    await db.batch(buildEmailConfirmationWrites(db, { userId: USER_ID, now }))

    expect(await user()).toMatchObject({ password: 'old-hash', emailVerifiedAt: now })
    expect((await user(OTHER_USER_ID))?.emailVerifiedAt).toBeNull()
    expect((await confirmationLinks()).map((link) => link.userId)).toEqual([OTHER_USER_ID])
    expect(await resetLinks()).toHaveLength(2)
  })
})
