import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountTabs } from '~~/shared/utils/accountTabs'

interface Session {
  userId: number | null
}

/** A tab that shows account 1. `answers` settle the questions to the server, in order. */
function setUp({ hidden = false, needsAccount = false } = {}) {
  const tab = { shownId: 1 as number | null, hidden, needsAccount, placingOrder: false }
  const answers: { resolve: (session: Session) => void; reject: (error: Error) => void }[] = []
  const show = vi.fn((session: Session) => {
    tab.shownId = session.userId
  })
  const reload = vi.fn()
  const tabs = createAccountTabs<Session>({
    shownId: () => tab.shownId,
    canChange: () => !tab.hidden && !tab.placingOrder,
    readSession: () =>
      new Promise((resolve, reject) => {
        answers.push({ resolve, reject })
      }),
    idOf: ({ userId }) => userId,
    pageNeedsAccount: () => tab.needsAccount,
    show,
    reload
  })
  return { tab, tabs, answers, show, reload }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('a visible tab', () => {
  it.each([2, null])('shows the account the server names: %s', async (userId) => {
    const { tabs, answers, show, reload } = setUp()
    const heard = tabs.hear(userId)
    answers[0]!.resolve({ userId })
    await heard
    expect(show).toHaveBeenCalledExactlyOnceWith({ userId })
    expect(reload).not.toHaveBeenCalled()
  })

  it.each([2, null])(
    'loads a page that depends on the account again, and shows nothing on it: %s',
    async (userId) => {
      const { tabs, answers, show, reload } = setUp({ needsAccount: true })
      const heard = tabs.hear(userId)
      answers[0]!.resolve({ userId })
      await heard
      expect(reload).toHaveBeenCalledTimes(1)
      expect(show).not.toHaveBeenCalled()
    }
  )

  it("doesn't ask when the other tab shows the same account", async () => {
    const { tabs, answers } = setUp()
    await tabs.hear(1)
    await tabs.catchUp()
    expect(answers).toHaveLength(0)
  })

  it('changes nothing when the server names the account already shown', async () => {
    // For example, the other tab's own check failed and it shows a guest.
    const { tabs, answers, show, reload } = setUp({ needsAccount: true })
    const heard = tabs.hear(null)
    answers[0]!.resolve({ userId: 1 })
    await heard
    await tabs.catchUp()
    expect([show.mock.calls.length, reload.mock.calls.length, answers.length]).toEqual([0, 0, 1])
  })
})

describe('a hidden tab', () => {
  it('asks once it is looked at', async () => {
    const { tab, tabs, answers, show } = setUp({ hidden: true })
    await tabs.hear(2)
    await tabs.catchUp()
    expect(answers).toHaveLength(0)

    tab.hidden = false
    const caughtUp = tabs.catchUp()
    answers[0]!.resolve({ userId: 2 })
    await caughtUp
    expect(show).toHaveBeenCalledExactlyOnceWith({ userId: 2 })
    await tabs.catchUp()
    expect(answers).toHaveLength(1)
  })

  it('still asks after another tab shows its own account: that tab may be wrong', async () => {
    // For example, a page that was still loading when the account signed out.
    const { tab, tabs, answers, show } = setUp({ hidden: true })
    await tabs.hear(null)
    await tabs.hear(1)
    tab.hidden = false
    const caughtUp = tabs.catchUp()
    answers[0]!.resolve({ userId: null })
    await caughtUp
    expect(show).toHaveBeenCalledExactlyOnceWith({ userId: null })
  })
})

describe('a tab that is placing an order', () => {
  it('waits until the order is done, then asks', async () => {
    const { tab, tabs, answers, reload } = setUp({ needsAccount: true })
    tab.placingOrder = true
    await tabs.hear(2)
    expect(answers).toHaveLength(0)

    tab.placingOrder = false
    const caughtUp = tabs.catchUp()
    answers[0]!.resolve({ userId: 2 })
    await caughtUp
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it("isn't interrupted by the answer to a check that had already started", async () => {
    const { tab, tabs, answers, reload } = setUp({ needsAccount: true })
    const heard = tabs.hear(2)
    tab.placingOrder = true
    answers[0]!.resolve({ userId: 2 })
    await heard
    expect(reload).not.toHaveBeenCalled()

    tab.placingOrder = false
    const caughtUp = tabs.catchUp()
    answers[1]!.resolve({ userId: 2 })
    await caughtUp
    expect(reload).toHaveBeenCalledTimes(1)
  })
})

describe('a check without an answer', () => {
  it.each([false, true])(
    'keeps the screen and asks again the next time (page needs an account: %s)',
    async (needsAccount) => {
      const { tabs, answers, show, reload } = setUp({ needsAccount })
      const heard = tabs.hear(2)
      answers[0]!.reject(new Error('no connection'))
      await heard
      expect([show.mock.calls.length, reload.mock.calls.length]).toEqual([0, 0])

      const caughtUp = tabs.catchUp()
      answers[1]!.resolve({ userId: 2 })
      await caughtUp
      expect(needsAccount ? reload : show).toHaveBeenCalledTimes(1)
    }
  )
})

describe('answers that come late', () => {
  it('ignores one that is older than a newer check', async () => {
    const { tabs, answers, show } = setUp()
    const first = tabs.hear(2)
    const second = tabs.hear(3)
    answers[1]!.resolve({ userId: 3 })
    await second
    answers[0]!.resolve({ userId: 2 })
    await first
    expect(show).toHaveBeenCalledExactlyOnceWith({ userId: 3 })
  })

  it('ignores one from before another tab signed in to the account shown here', async () => {
    // Signed out, then signed in again before the answer came.
    const { tabs, answers, show } = setUp()
    const first = tabs.hear(null)
    const second = tabs.hear(1)
    expect(answers).toHaveLength(2)
    answers[1]!.resolve({ userId: 1 })
    await second
    answers[0]!.resolve({ userId: null })
    await first
    expect(show).not.toHaveBeenCalled()
  })

  it('ignores one from before someone signed in in this tab', async () => {
    const { tab, tabs, answers, show, reload } = setUp()
    const heard = tabs.hear(null)
    tab.shownId = 5
    answers[0]!.resolve({ userId: null })
    await heard
    expect([show.mock.calls.length, reload.mock.calls.length]).toEqual([0, 0])
  })

  it("doesn't ask again after an older check fails, once a newer one worked", async () => {
    const { tabs, answers } = setUp()
    const first = tabs.hear(2)
    const second = tabs.hear(3)
    answers[1]!.resolve({ userId: 3 })
    await second
    answers[0]!.reject(new Error('no connection'))
    await first
    await tabs.catchUp()
    expect(answers).toHaveLength(2)
  })
})
