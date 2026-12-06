import { describe, expect, it } from 'vitest'
import { openShop, routeOfFile } from './harness'

describe('the handler test harness', () => {
  it('gives each file the address and method Nitro gives it', () => {
    expect(routeOfFile('../../../server/api/orders/index.post.ts')).toEqual({
      method: 'post',
      path: '/api/orders'
    })
    expect(routeOfFile('../../../server/api/admin/orders/[id].patch.ts')).toEqual({
      method: 'patch',
      path: '/api/admin/orders/:id'
    })
    expect(routeOfFile('../../../server/api/user/orders/[id]/proforma.get.ts')).toEqual({
      method: 'get',
      path: '/api/user/orders/:id/proforma'
    })
    expect(routeOfFile('../../../server/api/contact.post.ts')).toEqual({
      method: 'post',
      path: '/api/contact'
    })
  })

  it('answers 404 for an address no file has, and Nitro-style errors', async () => {
    const shop = await openShop()
    const answer = await shop.browser().get('/api/no-such-thing')
    expect(answer.status).toBe(404)
    const signedOut = await shop.browser().get('/api/user/orders')
    expect(signedOut.status).toBe(401)
    expect(signedOut.body.message).toMatch(/autentificat/)
  })
})
