// Stands in for Nuxt's '#imports' in handler tests (vitest.config.ts maps it
// here): nuxt-auth-utils reads its session and password settings from it, and
// the shop's handlers read the rest through the global useRuntimeConfig.
export const testRuntimeConfig = {
  session: {
    name: 'nuxt-session',
    password: 'handler-tests-session-password-at-least-32-characters',
    cookie: { sameSite: 'lax' as const },
    // As in nuxt.config.ts: a session only ever comes from the cookie.
    sessionHeader: false as const
  },
  hash: {},
  // Without a key no email is sent (server/utils/email.ts). A test that needs
  // emails sets one and replaces Resend.
  resendApiKey: '',
  adminEmail: 'admin-inbox@example.com',
  emailSubjectPrefix: '',
  public: { siteUrl: 'https://shop.example', sentryEnvironment: 'test' }
}

export const useRuntimeConfig = () => testRuntimeConfig
