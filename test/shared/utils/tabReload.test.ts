import { describe, expect, it } from 'vitest'
import { createTabReload, RELOAD_RESTART_AFTER_MS } from '~~/shared/utils/tabReload'

/** A visible tab that shows account 1. `log` has what it did, in order. */
function setUp() {
  const tab = {
    shownId: 1 as number | null,
    hidden: false,
    ordering: false,
    locked: false,
    time: 0
  }
  const log: string[] = []
  const reloads = createTabReload({
    shownId: () => tab.shownId,
    isHidden: () => tab.hidden,
    isBusy: () => tab.ordering || tab.locked,
    lock: () => {
      tab.locked = true
      log.push('lock')
    },
    reload: () => void log.push('reload'),
    now: () => tab.time
  })
  return { tab, log, reloads }
}

describe('createTabReload', () => {
  it('does nothing until another tab shows another account', () => {
    const { log, reloads } = setUp()
    reloads.reloadIfNeeded()
    reloads.hear(1)
    reloads.reloadIfNeeded()
    expect(log).toEqual([])
  })

  it.each([2, null])('locks the cart, then reloads, after another tab showed %s', (id) => {
    const { log, reloads } = setUp()
    reloads.hear(id)
    expect(log).toEqual([]) // only once the customer is back
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload'])
  })

  it('stays marked after a message that names its own account', () => {
    // That tab may be the one that is wrong, for example a page that was
    // still loading when the account signed out.
    const { log, reloads } = setUp()
    reloads.hear(null)
    reloads.hear(1)
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload'])
  })

  it('waits while it is hidden', () => {
    const { tab, log, reloads } = setUp()
    tab.hidden = true
    reloads.hear(2)
    reloads.reloadIfNeeded()
    expect(log).toEqual([])
    tab.hidden = false
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload'])
  })

  it('waits while an order is placed or the cart changes, until the customer comes back again', () => {
    const { tab, log, reloads } = setUp()
    tab.ordering = true
    reloads.hear(2)
    reloads.reloadIfNeeded()
    expect(log).toEqual([])
    tab.ordering = false
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload'])
  })

  it('starts the reload again when the page is still there, without locking again', () => {
    // The customer stopped the first reload. Its own lock doesn't count as busy.
    const { tab, log, reloads } = setUp()
    reloads.hear(2)
    reloads.reloadIfNeeded()
    expect(tab.locked).toBe(true)
    tab.time += RELOAD_RESTART_AFTER_MS
    reloads.reloadIfNeeded()
    tab.time += RELOAD_RESTART_AFTER_MS
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload', 'reload', 'reload'])
  })

  it('leaves a reload that just started alone', () => {
    // One click into a window: focus when pressed, click when released. Or
    // more clicks while a slow page loads.
    const { tab, log, reloads } = setUp()
    reloads.hear(2)
    reloads.reloadIfNeeded()
    tab.time += 150
    reloads.reloadIfNeeded()
    tab.time = RELOAD_RESTART_AFTER_MS - 1
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload'])

    tab.time = RELOAD_RESTART_AFTER_MS
    reloads.reloadIfNeeded()
    tab.time += 150
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload', 'reload'])
  })

  it("doesn't start it again while hidden", () => {
    const { tab, log, reloads } = setUp()
    reloads.hear(2)
    reloads.reloadIfNeeded()
    tab.hidden = true
    reloads.reloadIfNeeded()
    expect(log).toEqual(['lock', 'reload'])
  })
})
