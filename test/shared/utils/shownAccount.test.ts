import { describe, expect, it, vi } from 'vitest'
import {
  ACCOUNT_CHANGED_MESSAGE,
  ACCOUNT_HEADER,
  accountHeaderValue,
  shownAccountMatches,
  withShownAccount
} from '~~/shared/utils/shownAccount'

const page = { href: 'https://shop.test/checkout', origin: 'https://shop.test' }

/** A fetch that answers `answer` and keeps what it was sent. */
function setUp(answer = () => new Response('{}'), shownId: number | null = 7) {
  const sent: { input: RequestInfo | URL; headers: Headers }[] = []
  const onRefused = vi.fn()
  const send: typeof fetch = async (input, init) => {
    sent.push({ input, headers: new Headers(init?.headers) })
    return answer()
  }
  const wrapped = withShownAccount(send, { page, shownId: () => shownId, onRefused })
  return { sent, onRefused, wrapped }
}

const refusal = () =>
  new Response(
    JSON.stringify({
      statusCode: 409,
      message: ACCOUNT_CHANGED_MESSAGE,
      data: { accountChanged: true }
    }),
    { status: 409, headers: { 'content-type': 'application/json' } }
  )

describe('shownAccountMatches', () => {
  it('lets a request go ahead only for the account signed in', () => {
    expect(shownAccountMatches(accountHeaderValue(7), 7)).toBe(true)
    expect(shownAccountMatches(accountHeaderValue(null), null)).toBe(true)
    expect(shownAccountMatches(accountHeaderValue(7), 8)).toBe(false)
    expect(shownAccountMatches(accountHeaderValue(7), null)).toBe(false)
    expect(shownAccountMatches(accountHeaderValue(null), 7)).toBe(false)
    expect(shownAccountMatches('anything', 7)).toBe(false)
  })
})

describe('withShownAccount', () => {
  it.each([
    ['a path', '/api/cart'],
    ['the full address', 'https://shop.test/api/cart/3?x=1'],
    ['an address object', new URL('https://shop.test/api/orders')]
  ])('names the account on a request to the API given as %s', async (_, input) => {
    const { sent, wrapped } = setUp()
    await wrapped(input, { method: 'POST' })
    expect(sent[0]?.headers.get(ACCOUNT_HEADER)).toBe('7')
  })

  it('names a guest', async () => {
    const { sent, wrapped } = setUp(undefined, null)
    await wrapped('/api/login', { method: 'POST' })
    expect(sent[0]?.headers.get(ACCOUNT_HEADER)).toBe('guest')
  })

  it('keeps the headers the caller set, also on a Request', async () => {
    const { sent, wrapped } = setUp()
    await wrapped('/api/cart', { headers: { 'content-type': 'application/json' } })
    await wrapped(new Request('https://shop.test/api/cart', { headers: { accept: 'text/plain' } }))
    expect(sent[0]?.headers.get('content-type')).toBe('application/json')
    expect(sent[1]?.headers.get('accept')).toBe('text/plain')
    expect(sent[1]?.headers.get(ACCOUNT_HEADER)).toBe('7')
  })

  it.each([
    ['the session endpoint', '/api/_auth/session'],
    ['a page', '/checkout'],
    ['another site', 'https://sentry.example/api/1/envelope/'],
    ['the image CDN', 'https://cdn.shop.test/api/x.jpg']
  ])('leaves %s alone', async (_, input) => {
    const { sent, wrapped } = setUp()
    await wrapped(input)
    expect(sent[0]?.headers.get(ACCOUNT_HEADER)).toBeNull()
  })

  it('reloads on a refusal, and the caller can still read the answer', async () => {
    const { onRefused, wrapped } = setUp(refusal)
    const response = await wrapped('/api/cart', { method: 'POST' })
    expect(onRefused).toHaveBeenCalledOnce()
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ message: ACCOUNT_CHANGED_MESSAGE })
  })

  it.each([
    ['a price change', () => Response.json({ data: { priceChanged: true } }, { status: 409 })],
    ['an answer that is not JSON', () => new Response('Conflict', { status: 409 })],
    ['a refused sign-in', () => Response.json({ data: { accountChanged: true } }, { status: 401 })]
  ])("doesn't reload on %s", async (_, answer) => {
    const { onRefused, wrapped } = setUp(answer)
    await wrapped('/api/orders', { method: 'POST' })
    expect(onRefused).not.toHaveBeenCalled()
  })
})
