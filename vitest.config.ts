import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Plain Vitest (no Nuxt runtime). The request handlers run in test/server/handlers
// through a small harness instead of a Nuxt build: '#imports' points at its
// stand-in, and nuxt-auth-utils is inlined so that alias reaches it. Aliases
// mirror the project's so tests import like the app does.
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  test: {
    environment: 'node',
    // Run in UTC like Cloudflare Workers, so time zone bugs show up in tests
    // even on a machine set to Romanian time.
    env: { TZ: 'UTC' },
    include: ['test/**/*.test.ts'],
    server: { deps: { inline: [/nuxt-auth-utils/] } },
    coverage: {
      provider: 'v8',
      include: ['shared/**/*.ts', 'app/composables/**/*.ts', 'scripts/lib/**/*.ts']
    }
  },
  resolve: {
    alias: {
      '#shared': r('./shared'),
      '~~': r('.'),
      '@@': r('.'),
      '~': r('./app'),
      '@': r('./app'),
      '#imports': r('./test/server/handlers/nuxtImports.ts')
    }
  }
})
