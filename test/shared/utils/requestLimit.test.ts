import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { requestLimit } from '~~/shared/utils/requestLimit'

describe('requestLimit', () => {
  it('stops a request after 15 seconds', () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    const signal = requestLimit()
    expect(timeout).toHaveBeenCalledExactlyOnceWith(15_000)
    expect(signal).toBe(timeout.mock.results[0]!.value)
    timeout.mockRestore()
  })
})

// Cart and favorites requests wait for each other, so each one needs the
// limit. $fetch's `timeout` isn't one: it covers neither the automatic retry
// nor a stalled answer.
describe('requests that others wait for', () => {
  const root = join(import.meta.dirname, '../../..')

  it.each([
    ['app/composables/useCart.ts', 5],
    ['app/composables/useFavorites.ts', 3],
    ['app/plugins/account.client.ts', 1],
    ['app/pages/user/comenzi.vue', 1]
  ])('%s gives each of its %i requests the limit', (file, count) => {
    const source = readFileSync(join(root, file), 'utf8')
    // Each call up to its closing bracket. "Comanda din nou" is the only
    // request in comenzi.vue that the cart waits for.
    const calls = [...source.matchAll(/\$fetch\((?:[^()]|\([^()]*\))*\)/g)]
      .map(([call]) => call)
      .filter((call) => !file.endsWith('comenzi.vue') || call.includes('/reorder'))
    expect(calls).toHaveLength(count)
    for (const call of calls) {
      expect(call).toContain('signal: requestLimit()')
      expect(call).not.toContain('timeout')
    }
  })
})
