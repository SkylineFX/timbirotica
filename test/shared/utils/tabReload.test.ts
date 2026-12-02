import { describe, expect, it } from 'vitest'
import { createTabReload } from '~~/shared/utils/tabReload'

/**
 * A visible tab that shows account 1, while account `server.signedIn` is
 * signed in. `log` has what it did, in order: each question to the server, and
 * each reload. `answer()` lets the server answer the oldest question.
 */
function setUp() {
  const tab = { shownId: 1 as number | null, hidden: false, busy: false }
  const server = { signedIn: 2 as number | null, fails: false }
  const log: string[] = []
  const waiting: (() => void)[] = []
  const reloads = createTabReload({
    shownId: () => tab.shownId,
    isHidden: () => tab.hidden,
    isBusy: () => tab.busy,
    signedInId: () => {
      log.push('ask')
      return new Promise((resolve, reject) => {
        waiting.push(() => (server.fails ? reject(new Error('offline')) : resolve(server.signedIn)))
      })
    },
    reload: () => void log.push('reload')
  })
  // Answers the oldest question, then lets the tab act on it.
  const answer = async () => {
    waiting.shift()?.()
    await new Promise((resolve) => setTimeout(resolve))
  }
  // The customer comes back, and the server answers.
  const comeBack = async () => {
    const check = reloads.reloadIfNeeded()
    await answer()
    await check
  }
  return { tab, server, log, reloads, answer, comeBack }
}

describe('createTabReload', () => {
  it("doesn't ask the server until another tab shows another account", async () => {
    const { log, reloads, comeBack } = setUp()
    await comeBack()
    reloads.hear(1)
    await comeBack()
    expect(log).toEqual([])
  })

  it.each([2, null])(
    'asks the server once the customer is back, then reloads when %s is signed in',
    async (signedIn) => {
      const { server, log, reloads, comeBack } = setUp()
      server.signedIn = signedIn
      reloads.hear(signedIn)
      expect(log).toEqual([]) // only once the customer is back
      await comeBack()
      expect(log).toEqual(['ask', 'reload'])
    }
  )

  it("doesn't reload when its own account is still signed in, and stops asking", async () => {
    // Another tab signed out and in again with the same account, or was wrong.
    const { server, log, reloads, comeBack } = setUp()
    server.signedIn = 1
    reloads.hear(null)
    await comeBack()
    await comeBack()
    expect(log).toEqual(['ask'])
  })

  it('asks again after a later message', async () => {
    const { server, log, reloads, comeBack } = setUp()
    server.signedIn = 1
    reloads.hear(null)
    await comeBack()
    server.signedIn = 2
    reloads.hear(2)
    await comeBack()
    expect(log).toEqual(['ask', 'ask', 'reload'])
  })

  it('stays marked when another tab spoke while the server answered', async () => {
    const { server, log, reloads, answer, comeBack } = setUp()
    server.signedIn = 1
    reloads.hear(null)
    const check = reloads.reloadIfNeeded()
    reloads.hear(2) // the server's answer may be from before this
    await answer()
    await check
    server.signedIn = 2
    await comeBack()
    expect(log).toEqual(['ask', 'ask', 'reload'])
  })

  it('asks once at a time', async () => {
    // One click into a window sends focus, then click.
    const { log, reloads, answer } = setUp()
    reloads.hear(2)
    const focus = reloads.reloadIfNeeded()
    const click = reloads.reloadIfNeeded()
    await answer()
    await Promise.all([focus, click])
    expect(log).toEqual(['ask', 'reload'])
  })

  it('waits while it is hidden', async () => {
    const { tab, log, reloads, comeBack } = setUp()
    reloads.hear(2)
    tab.hidden = true
    await comeBack()
    expect(log).toEqual([])
    tab.hidden = false
    await comeBack()
    expect(log).toEqual(['ask', 'reload'])
  })

  it('stays marked when it is hidden or busy by the time the server answers', async () => {
    const { tab, log, reloads, answer, comeBack } = setUp()
    reloads.hear(2)
    const first = reloads.reloadIfNeeded()
    tab.hidden = true
    await answer()
    await first
    tab.hidden = false
    const second = reloads.reloadIfNeeded()
    tab.busy = true // an order is placed, or the cart changes
    await answer()
    await second
    expect(log).toEqual(['ask', 'ask'])
    tab.busy = false
    await comeBack()
    expect(log).toEqual(['ask', 'ask', 'ask', 'reload'])
  })

  it('stays marked when the server gives no answer', async () => {
    const { server, log, reloads, comeBack } = setUp()
    reloads.hear(2)
    server.fails = true
    await comeBack()
    server.fails = false
    await comeBack()
    expect(log).toEqual(['ask', 'ask', 'reload'])
  })

  it('compares with the account it shows when the answer comes', async () => {
    // The customer signed in as account 2 in this tab while it asked.
    const { tab, log, reloads, answer } = setUp()
    reloads.hear(2)
    const check = reloads.reloadIfNeeded()
    tab.shownId = 2
    await answer()
    await check
    expect(log).toEqual(['ask'])
  })

  it('asks nothing more once it reloads', async () => {
    const { log, reloads, comeBack } = setUp()
    reloads.hear(2)
    await comeBack()
    reloads.hear(3)
    await comeBack()
    expect(log).toEqual(['ask', 'reload'])
  })

  it('reloads each time the server refuses a request, also after a reload the customer stopped', async () => {
    const { log, reloads, comeBack } = setUp()
    reloads.refused()
    reloads.hear(2)
    await comeBack()
    reloads.refused()
    expect(log).toEqual(['reload', 'reload'])
  })
})
