import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import { safeParseInRomanian } from '~~/server/utils/validation'
import { orderPayloadSchema } from '~~/shared/constants/order'

const firstError = (schema: z.ZodType, value: unknown) =>
  safeParseInRomanian(schema, value).error?.issues[0]?.message

describe('safeParseInRomanian', () => {
  const schema = z.object({
    withMessage: z.string('Numele este obligatoriu').min(2, 'Numele este prea scurt'),
    without: z.number().int()
  })

  it('keeps the messages written in the schema', () => {
    expect(firstError(schema, { withMessage: 'A', without: 1 })).toBe('Numele este prea scurt')
    expect(firstError(schema, { without: 1 })).toBe('Numele este obligatoriu')
  })

  it('never uses zod’s English messages', () => {
    for (const value of [{ withMessage: 'Ana', without: 'x' }, { withMessage: 'Ana' }, null]) {
      expect(firstError(schema, value)).toBe('Date invalide.')
    }
    expect(firstError(orderPayloadSchema, { shippingMethod: 'drone' })).toBe('Date invalide.')
  })
})

// Each of these has its own helper: readValidatedBody sends zod's raw issue list
// to the customer, requireUserSession answers in English, and Number() or
// parseInt() on an id turns a bad address into a 500 or another row.
describe('API handlers', () => {
  const apiDir = fileURLToPath(new URL('../../server/api', import.meta.url))
  const files = readdirSync(apiDir, { recursive: true, encoding: 'utf8' }).filter((file) =>
    file.endsWith('.ts')
  )

  it.each(files)('%s uses the shared helpers', (file) => {
    const source = readFileSync(join(apiDir, file), 'utf8')
    expect(source).not.toMatch(/\breadValidatedBody\b/)
    expect(source).not.toMatch(/\brequireUserSession\b/)
    expect(source).not.toMatch(/getRouterParam\(event, 'id'\)/)
    // Messages sent to the customer are in Romanian.
    expect(source).not.toMatch(/essage: '[^']*(Unauthorized|not found|Missing|Invalid )/)
  })
})
