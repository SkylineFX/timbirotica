import { describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { addCustomer, openShop, routeOfFile } from './harness'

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
    // A folder named server above the repository, or a file whose name starts with it.
    expect(routeOfFile('/home/server/shop/server/api/admin/server-status.get.ts')).toEqual({
      method: 'get',
      path: '/api/admin/server-status'
    })
  })

  it('answers 404 for an address no file has, and Nitro-style errors', async () => {
    const shop = await openShop()
    const answer = await shop.browser().get('/api/no-such-thing')
    expect(answer.status).toBe(404)
    // A known address asked with the wrong method falls through to Nuxt's page
    // renderer, which answers 404 (checked in the local app, 6 December).
    const wrongMethod = await shop.browser().request('DELETE', '/api/contact')
    expect([wrongMethod.status, wrongMethod.body.message]).toEqual([
      404,
      'Page not found: /api/contact'
    ])
    const signedOut = await shop.browser().get('/api/user/orders')
    expect(signedOut.status).toBe(401)
    expect(signedOut.body.message).toMatch(/autentificat/)
    expect((await shop.browser().get('/api/no-such-thing')).body.message).toBeTruthy()
  })

  it('answers a crash with "Server Error" and nothing of the error, as Nitro does', async () => {
    const shop = await openShop()
    const customer = shop.browser()
    await customer.signInAs(await addCustomer(shop.db))
    await shop.db.run(sql`DROP TABLE favorites`)
    const answer = await customer.get('/api/favorites')
    expect([answer.status, answer.body]).toEqual([
      500,
      { statusCode: 500, message: 'Server Error' }
    ])
    expect(shop.serverErrors).toHaveLength(1)
  })
})
