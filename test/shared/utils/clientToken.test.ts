import { describe, expect, it } from 'vitest'
import { clientTokenSchema, newClientToken } from '~~/shared/utils/clientToken'

describe('newClientToken', () => {
  it('makes tokens the server accepts, a new one each time', () => {
    const tokens = Array.from({ length: 50 }, newClientToken)
    for (const token of tokens) expect(clientTokenSchema.safeParse(token).success).toBe(true)
    expect(new Set(tokens).size).toBe(tokens.length)
  })
})

describe('clientTokenSchema', () => {
  it('refuses anything else', () => {
    for (const value of ['', 'A'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), 'g'.repeat(32), 42]) {
      expect(clientTokenSchema.safeParse(value).success).toBe(false)
    }
  })
})
