import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountFavorites, type FavoritesEvent } from '~~/shared/utils/accountFavorites'

interface Favorite {
  id: number
  productId: number
}

/** A request the test answers when it wants to. */
function pendingRequest<T = void>() {
  let answer!: (value: T) => void
  let fail!: (error: Error) => void
  const done = new Promise<T>((resolve, reject) => {
    answer = resolve
    fail = reject
  })
  return { done, answer, fail }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
const favorite = (id: number, productId: number): Favorite => ({ id, productId })
const TEMPORARY = 999_999

/** Products 10 and 20 are favorites. `log` has the requests that were sent. */
function setUp() {
  const log: string[] = []
  const events: FavoritesEvent[] = []
  const screen = { value: [] as Favorite[] }
  const handlers = {
    read: async () => [favorite(1, 10), favorite(2, 20)],
    save: async (productId: number) => productId * 100,
    delete: async (_id: number): Promise<void> => {}
  }
  const open = () =>
    createAccountFavorites<Favorite>({
      favorites: screen,
      readFavorites: () => {
        log.push('read')
        return handlers.read()
      },
      saveFavorite: (productId) => {
        log.push(`save ${productId}`)
        return handlers.save(productId)
      },
      deleteFavorite: (id) => {
        log.push(`delete ${id}`)
        return handlers.delete(id)
      },
      notify: (event) => events.push(event)
    })
  return { log, events, screen, handlers, open }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('loading', () => {
  it('loads the list once, even if it is empty', async () => {
    const { log, handlers, open } = setUp()
    handlers.read = async () => []
    const list = open()
    expect(await Promise.all([list.load(), list.load()])).toEqual([true, true])
    expect(await list.load()).toBe(true)
    expect(log).toEqual(['read'])
  })

  it('tries again after a failure', async () => {
    const { log, events, screen, handlers, open } = setUp()
    const read = handlers.read
    handlers.read = () => Promise.reject(new Error('no answer'))
    const list = open()
    expect(await list.load()).toBe(false)
    expect(events).toEqual(['loadFailed'])

    handlers.read = read
    expect(await list.load()).toBe(true)
    expect(log).toEqual(['read', 'read'])
    expect(screen.value).toHaveLength(2)
  })
})

describe('adding', () => {
  it('waits for a list still loading, which would replace it', async () => {
    const { log, events, screen, handlers, open } = setUp()
    const read = pendingRequest<Favorite[]>()
    handlers.read = () => read.done
    const list = open()
    void list.load()
    const added = list.add(favorite(TEMPORARY, 30))
    await settle()
    expect(screen.value).toEqual([])

    read.answer([favorite(1, 10)])
    await added
    expect(screen.value).toEqual([favorite(3000, 30), favorite(1, 10)])
    expect([log, events]).toEqual([['read', 'save 30'], ['added']])
  })

  it('adds nothing when the list could not be loaded', async () => {
    const { log, screen, handlers, open } = setUp()
    handlers.read = () => Promise.reject(new Error('no answer'))
    await open().add(favorite(TEMPORARY, 30))
    expect([log, screen.value]).toEqual([['read'], []])
  })

  it("doesn't add a product twice", async () => {
    const { log, events, open } = setUp()
    await open().add(favorite(TEMPORARY, 10))
    expect([log, events]).toEqual([['read'], ['alreadyAdded']])
  })

  it('takes it off again when saving fails', async () => {
    const { events, screen, handlers, open } = setUp()
    handlers.save = () => Promise.reject(new Error('refused'))
    await open().add(favorite(TEMPORARY, 30))
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
    expect(events).toEqual(['addFailed'])
  })
})

describe('several favorites added at once', () => {
  it('shows the newest first, before and after they are saved', async () => {
    const { screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const request = pendingRequest()
    handlers.save = (productId) => request.done.then(() => productId * 100)
    const changes = [list.add(favorite(TEMPORARY, 30)), list.add(favorite(TEMPORARY + 1, 40))]
    await settle()
    const products = () => screen.value.map(({ productId }) => productId)
    expect(products()).toEqual([40, 30, 10, 20])

    request.answer()
    await Promise.all(changes)
    expect(products()).toEqual([40, 30, 10, 20])
    expect(screen.value.map(({ id }) => id)).toEqual([4000, 3000, 1, 2])
  })
})

describe('removing', () => {
  it('puts back only the favorite that could not be removed, in its place', async () => {
    const { events, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const first = pendingRequest()
    handlers.delete = (id) => (id === 1 ? first.done : Promise.resolve())
    const removals = [list.remove(1), list.remove(2)]
    expect(screen.value).toEqual([])
    await settle()
    first.fail(new Error('refused'))
    await Promise.all(removals)
    expect(screen.value).toEqual([favorite(1, 10)])
    expect(events).toEqual(['removed', 'removeFailed'])
  })

  it('deletes the saved favorite when it is removed while being added', async () => {
    const { log, screen, handlers, open } = setUp()
    const list = open()
    const save = pendingRequest<number>()
    handlers.save = () => save.done
    const added = list.add(favorite(TEMPORARY, 30))
    await settle()
    const removed = list.remove(TEMPORARY)
    await settle()
    expect(log).toEqual(['read', 'save 30'])

    save.answer(77)
    await Promise.all([added, removed])
    expect(log).toEqual(['read', 'save 30', 'delete 77'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
  })

  it('saves it again only after its removal, and never lists it twice', async () => {
    const { log, events, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const removal = pendingRequest()
    handlers.delete = () => removal.done
    handlers.save = async () => 1 // still saved, as its removal failed
    const removed = list.remove(1)
    const added = list.add(favorite(TEMPORARY, 10))
    await settle()
    expect(log).toEqual(['read', 'delete 1'])

    removal.fail(new Error('refused'))
    await Promise.all([removed, added])
    expect(log).toEqual(['read', 'delete 1', 'save 10'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
    expect(events).toEqual(['removeFailed', 'added'])
  })

  it('stays off screen when removed, added and removed again, and the first removal fails', async () => {
    const { log, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const firstRemoval = pendingRequest()
    let removals = 0
    handlers.delete = () => (removals++ === 0 ? firstRemoval.done : Promise.resolve())
    handlers.save = async () => 1 // still saved, as its first removal failed
    const changes = [list.remove(1), list.add(favorite(TEMPORARY, 10))]
    await settle()
    changes.push(list.remove(TEMPORARY))
    firstRemoval.fail(new Error('refused'))
    await Promise.all(changes)
    expect(log).toEqual(['read', 'delete 1', 'save 10', 'delete 1'])
    expect(screen.value).toEqual([favorite(2, 20)])
  })

  it('comes back when its last removal fails too', async () => {
    const { screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const request = pendingRequest()
    handlers.delete = () => request.done
    handlers.save = async () => 1
    const changes = [list.remove(1), list.add(favorite(TEMPORARY, 10))]
    await settle()
    changes.push(list.remove(TEMPORARY))
    request.fail(new Error('refused'))
    await Promise.all(changes)
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
  })

  it('stays in its place when both its removal and adding it again fail', async () => {
    const { log, events, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const removal = pendingRequest()
    handlers.delete = () => removal.done
    handlers.save = () => Promise.reject(new Error('refused'))
    const changes = [list.remove(2), list.add(favorite(TEMPORARY, 20))]
    await settle()
    removal.fail(new Error('refused'))
    await Promise.all(changes)
    expect(log).toEqual(['read', 'delete 2', 'save 20'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
    expect(events).toEqual(['removeFailed', 'addFailed'])
  })

  it("doesn't come back for a moment while its removal is still being saved", async () => {
    const { log, screen, handlers, open } = setUp()
    const list = open()
    const save = pendingRequest<number>()
    const removal = pendingRequest()
    handlers.save = () => save.done
    handlers.delete = () => removal.done
    const changes = [list.add(favorite(TEMPORARY, 30))]
    await settle()
    changes.push(list.remove(TEMPORARY))
    save.answer(77)
    await settle()
    expect(log).toEqual(['read', 'save 30', 'delete 77'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])

    removal.answer()
    await Promise.all(changes)
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
  })

  it('stays off screen when adding it fails after it was removed again', async () => {
    const { log, screen, handlers, open } = setUp()
    const list = open()
    const save = pendingRequest<number>()
    handlers.save = () => save.done
    handlers.delete = () => Promise.reject(new Error('refused'))
    const changes = [list.add(favorite(TEMPORARY, 30))]
    await settle()
    changes.push(list.remove(TEMPORARY))
    save.fail(new Error('refused'))
    await Promise.all(changes)
    // Nothing was saved, so there is nothing to delete.
    expect(log).toEqual(['read', 'save 30'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
  })

  it("doesn't make other products wait", async () => {
    const { log, handlers, open } = setUp()
    const list = open()
    await list.load()
    handlers.delete = () => new Promise(() => {})
    void list.remove(1)
    void list.remove(2)
    void list.add(favorite(TEMPORARY, 30))
    await settle()
    expect(log).toEqual(['read', 'delete 1', 'delete 2', 'save 30'])
  })
})

describe('closing, when the account changes', () => {
  it('never shows a list or a message that comes late', async () => {
    const { events, screen, handlers, open } = setUp()
    const read = pendingRequest<Favorite[]>()
    handlers.read = () => read.done
    const list = open()
    const loading = list.load()
    const adding = list.add(favorite(TEMPORARY, 30))
    list.close()
    screen.value = [favorite(50, 5)] // the next account's favorite
    read.answer([favorite(1, 10)])
    expect(await loading).toBe(false)
    await adding
    expect([screen.value, events]).toEqual([[favorite(50, 5)], []])
  })

  it('never puts back a favorite of the last account', async () => {
    const { events, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const request = pendingRequest()
    handlers.delete = () => request.done
    handlers.save = () => request.done.then(() => 1)
    const changes = [list.remove(1), list.add(favorite(TEMPORARY, 30))]
    await settle()
    list.close()
    screen.value = [favorite(50, 5)]
    request.fail(new Error('refused'))
    await Promise.all(changes)
    expect([screen.value, events]).toEqual([[favorite(50, 5)], []])
  })

  it("doesn't send a change that was still waiting", async () => {
    const { log, handlers, open } = setUp()
    const list = open()
    await list.load()
    const removal = pendingRequest()
    handlers.delete = () => removal.done
    const changes = [list.remove(1), list.add(favorite(TEMPORARY, 10))]
    await settle()
    list.close()
    removal.answer()
    await Promise.all(changes)
    expect(log).toEqual(['read', 'delete 1'])
  })
})
