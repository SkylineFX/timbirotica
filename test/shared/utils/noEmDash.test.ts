import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

const EM_DASH = '\u2014'
const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const SOURCE_DIRS = ['app', 'server', 'shared'] as const
const EXTENSIONS = /\.(vue|ts|js|mjs|css)$/

function listSourceFiles(): string[] {
  return SOURCE_DIRS.flatMap((dir) =>
    readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
      .filter((file) => EXTENSIONS.test(file))
      .map((file) => join(dir, file))
  )
}

describe('no em dashes in source code', () => {
  it('app, server, and shared files contain no em dashes', () => {
    const offenders: string[] = []
    for (const rel of listSourceFiles()) {
      const text = readFileSync(join(ROOT, rel), 'utf8')
      if (text.includes(EM_DASH)) {
        const lines = text
          .split('\n')
          .map((line, i) => (line.includes(EM_DASH) ? i + 1 : null))
          .filter((n): n is number => n !== null)
        offenders.push(`${rel}:${lines.join(',')}`)
      }
    }
    expect(offenders).toEqual([])
  })
})
