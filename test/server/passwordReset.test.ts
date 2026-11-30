import { describe, it, expect } from 'vitest'
import { PASSWORD_EMAIL_INTERVAL, secondsUntilPasswordEmail } from '~~/server/utils/passwordReset'

describe('secondsUntilPasswordEmail', () => {
  const sentAt = 1_800_000_000

  it('allows an email when the account has no reset link', () => {
    expect(secondsUntilPasswordEmail(undefined, sentAt)).toBe(0)
  })

  it('counts down from the last link', () => {
    expect(secondsUntilPasswordEmail(sentAt, sentAt)).toBe(PASSWORD_EMAIL_INTERVAL)
    expect(secondsUntilPasswordEmail(sentAt, sentAt + 20)).toBe(PASSWORD_EMAIL_INTERVAL - 20)
    expect(secondsUntilPasswordEmail(sentAt, sentAt + PASSWORD_EMAIL_INTERVAL - 1)).toBe(1)
  })

  it('allows an email again after the interval', () => {
    expect(secondsUntilPasswordEmail(sentAt, sentAt + PASSWORD_EMAIL_INTERVAL)).toBe(0)
    expect(secondsUntilPasswordEmail(sentAt, sentAt + 3600)).toBe(0)
  })
})
