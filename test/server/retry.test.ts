import { describe, expect, it, vi } from 'vitest'
import { withRetries } from '~~/server/utils/retry'

describe('withRetries', () => {
  it('gives the first try that works', async () => {
    const attempt = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce('sent')
    await expect(withRetries(attempt, [0, 0])).resolves.toBe('sent')
    expect(attempt).toHaveBeenCalledTimes(2)
  })

  it('tries once more than there are waits, then throws the last error', async () => {
    const attempt = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('first'))
      .mockRejectedValueOnce(new Error('second'))
      .mockRejectedValueOnce(new Error('third'))
    await expect(withRetries(attempt, [0, 0])).rejects.toThrow('third')
    expect(attempt).toHaveBeenCalledTimes(3)
  })

  it('tries once when the first try works', async () => {
    const attempt = vi.fn(async () => false)
    await expect(withRetries(attempt, [0, 0])).resolves.toBe(false)
    expect(attempt).toHaveBeenCalledTimes(1)
  })
})
