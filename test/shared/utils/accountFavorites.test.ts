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

describe('one change to a product at a time', () => {
  it('ignores removing it, everywhere, while it is being added', async () => {
    const { log, screen, handlers, open } = setUp()
    const list = open()
    const save = pendingRequest<number>()
    handlers.save = () => save.done
    const added = list.add(favorite(TEMPORARY, 30))
    await settle()
    await list.remove(TEMPORARY)
    expect(screen.value.map(({ productId }) => productId)).toEqual([30, 10, 20])

    save.answer(77)
    await added
    await list.remove(77) // works once it is saved
    expect(log).toEqual(['read', 'save 30', 'delete 77'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
  })

  it('ignores adding it again while it is being removed', async () => {
    const { log, events, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const removal = pendingRequest()
    handlers.delete = () => removal.done
    const removed = list.remove(1)
    await settle()
    await list.add(favorite(TEMPORARY, 10))
    expect(screen.value).toEqual([favorite(2, 20)])

    removal.answer()
    await removed
    expect(log).toEqual(['read', 'delete 1'])
    expect(events).toEqual(['removed'])
  })

  it('shows what is saved when a removal fails and adding it again was ignored', async () => {
    // The order of events behind three earlier bugs: remove, add again, then the removal fails.
    const { log, events, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    const removal = pendingRequest()
    handlers.delete = () => removal.done
    const removed = list.remove(1)
    await settle()
    await list.add(favorite(TEMPORARY, 10))
    removal.fail(new Error('refused'))
    await removed
    expect(log).toEqual(['read', 'delete 1'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
    expect(events).toEqual(['removeFailed'])
  })

  it('shows nothing and deletes nothing when adding fails and removing it was ignored', async () => {
    const { log, events, screen, handlers, open } = setUp()
    const list = open()
    const save = pendingRequest<number>()
    handlers.save = () => save.done
    const added = list.add(favorite(TEMPORARY, 30))
    await settle()
    await list.remove(TEMPORARY)
    save.fail(new Error('refused'))
    await added
    expect(log).toEqual(['read', 'save 30'])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
    expect(events).toEqual(['addFailed'])
  })

  it('takes a change again once the last one failed', async () => {
    const { log, screen, handlers, open } = setUp()
    const list = open()
    await list.load()
    handlers.delete = () => Promise.reject(new Error('refused'))
    await list.remove(1)
    handlers.delete = async () => {}
    await list.remove(1)
    expect(log).toEqual(['read', 'delete 1', 'delete 1'])
    expect(screen.value).toEqual([favorite(2, 20)])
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

  it("doesn't send changes asked for after it closed", async () => {
    const { log, events, screen, open } = setUp()
    const list = open()
    await list.load()
    list.close()
    await list.add(favorite(TEMPORARY, 30))
    await list.remove(1)
    expect(log).toEqual(['read'])
    expect(events).toEqual([])
    expect(screen.value).toEqual([favorite(1, 10), favorite(2, 20)])
  })
})
