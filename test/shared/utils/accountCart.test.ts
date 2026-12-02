import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountCart } from '~~/shared/utils/accountCart'
import { CartChangeNotSentError } from '~~/shared/utils/cart'

interface Line {
  id: number
  quantity: number
}

/** A request the test answers when it wants to. */
function pendingRequest() {
  let answer!: () => void
  let fail!: (error: Error) => void
  const done = new Promise<void>((resolve, reject) => {
    answer = resolve
    fail = reject
  })
  return { done, answer, fail }
}

/** Lets everything that isn't waiting for a request run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

/**
 * A cart with two lines on a pretend server. `log` has every request in the
 * order it was sent. A test replaces a handler to delay or fail that request.
 */
function setUp({ quantityDelayMs = 0 } = {}) {
  const log: string[] = []
  const server = { lines: [line(1, 2), line(2, 5)] }
  const handlers = {
    read: async (): Promise<Line[]> => server.lines.map((l) => ({ ...l })),
    quantity: async (_lineId: number, _quantity: number): Promise<void> => {},
    removal: async (_lineId: number): Promise<void> => {}
  }
  const screen = {
    lines: { value: [] as Line[] },
    isBusy: { value: false },
    editsPaused: { value: false }
  }
  const onEditFailed = vi.fn()
  const onReady = vi.fn(() => void log.push('ready'))
  const open = () =>
    createAccountCart<Line>({
      ...screen,
      readLines: () => {
        log.push('read')
        return handlers.read()
      },
      saveQuantity: (lineId, quantity, { keepalive }) => {
        log.push(`quantity ${lineId}=${quantity}${keepalive ? ' keepalive' : ''}`)
        return handlers.quantity(lineId, quantity)
      },
      saveRemoval: (lineId) => {
        log.push(`remove ${lineId}`)
        return handlers.removal(lineId)
      },
      onReady,
      onEditFailed,
      quantityDelayMs
    })
  const request = (name: string, result: Promise<void> = Promise.resolve()) => {
    return async () => {
      log.push(name)
      await result
      return name
    }
  }
  return { log, server, handlers, screen, onReady, onEditFailed, open, request }
}

const line = (id: number, quantity: number): Line => ({ id, quantity })
const load = (cart: ReturnType<ReturnType<typeof setUp>['open']>) => cart.load(async () => {})

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('loading', () => {
  it('shows the cart the server holds, and lets its lines be edited only then', async () => {
    const { screen, open } = setUp()
    const cart = open()
    expect([cart.needsRead(), screen.editsPaused.value]).toEqual([true, true])

    const loading = load(cart)
    expect(screen.isBusy.value).toBe(true)
    await loading

    expect(screen.lines.value).toEqual([line(1, 2), line(2, 5)])
    expect(cart.needsRead()).toBe(false)
    expect([screen.isBusy.value, screen.editsPaused.value]).toEqual([false, false])
  })

  it('keeps the screen, with its lines paused, when the work before the read fails', async () => {
    const { log, screen, open } = setUp()
    screen.lines.value = [line(99, 1)] // a guest's line
    const cart = open()
    const failure = new Error('merge failed')

    await expect(cart.load(() => Promise.reject(failure))).rejects.toBe(failure)

    expect(log).toEqual([])
    expect(screen.lines.value).toEqual([line(99, 1)])
    expect([screen.isBusy.value, screen.editsPaused.value]).toEqual([false, true])
    cart.setQuantity(99, 3)
    await cart.remove(99)
    expect(log).toEqual([])
    expect(screen.lines.value).toEqual([line(99, 1)])
  })

  it('keeps the screen when the read fails, and the next load can work', async () => {
    const { handlers, screen, open, server } = setUp()
    const cart = open()
    const read = handlers.read
    handlers.read = () => Promise.reject(new Error('no answer'))
    await load(cart)
    expect([cart.needsRead(), screen.isBusy.value]).toEqual([true, false])

    handlers.read = read
    await load(cart)
    expect(cart.needsRead()).toBe(false)
    expect(screen.lines.value).toEqual(server.lines)
  })

  it('is ready each time the work before the read worked, before the read', async () => {
    const { log, onReady, open } = setUp()
    const cart = open()
    const merge = pendingRequest()
    const failing = cart.load(() => Promise.reject(new Error('merge failed')))
    await expect(failing).rejects.toThrow('merge failed')
    expect(onReady).not.toHaveBeenCalled()

    const working = cart.load(() => merge.done)
    await settle()
    expect(onReady).not.toHaveBeenCalled() // not while the guest cart is being sent
    merge.answer()
    await working
    await load(cart)
    expect(log).toEqual(['ready', 'read', 'ready', 'read'])
  })

  it('is never ready once closed, even if the work had started', async () => {
    const { onReady, open } = setUp()
    const cart = open()
    const merge = pendingRequest()
    const loading = cart.load(() => merge.done)
    await settle()
    cart.close()
    merge.answer()
    await loading
    await load(cart)
    expect(onReady).not.toHaveBeenCalled()
  })
})

describe('whole-cart work', () => {
  it('runs one at a time, and reads the cart after each one', async () => {
    const { log, open, request } = setUp()
    const cart = open()
    const first = pendingRequest()
    const one = cart.change(request('add one', first.done))
    const two = cart.change(request('add two'))
    await settle()
    expect(log).toEqual(['add one'])

    first.answer()
    expect(await Promise.all([one, two])).toEqual(['add one', 'add two'])
    await cart.whenIdle()
    expect(log).toEqual(['add one', 'read', 'add two', 'read'])
  })

  it('reads the cart after a failure too, and the next work still runs', async () => {
    const { log, open, request, screen } = setUp()
    const cart = open()
    const failure = new Error('refused')
    const failed = cart.change(() => Promise.reject(failure))
    const next = cart.change(request('add'))

    await expect(failed).rejects.toBe(failure)
    await next
    await cart.whenIdle()
    expect(log).toEqual(['read', 'add', 'read'])
    expect(screen.isBusy.value).toBe(false)
  })

  it('gives its result or failure before the read, and stays busy until the read', async () => {
    const { handlers, open, request, screen } = setUp()
    const cart = open()
    await load(cart)
    const read = pendingRequest()
    const readLines = handlers.read
    handlers.read = () => read.done.then(readLines)

    await expect(cart.change(() => Promise.reject(new Error('refused')))).rejects.toThrow('refused')
    const added = cart.change(request('add'))
    expect([screen.isBusy.value, screen.editsPaused.value]).toEqual([true, true])
    let idle = false
    void cart.whenIdle().then(() => (idle = true))
    await settle()
    expect(idle).toBe(false)

    read.answer()
    expect(await added).toBe('add')
    await cart.whenIdle()
    expect([screen.isBusy.value, screen.editsPaused.value]).toEqual([false, false])
  })

  it('needs a new read when the read after a change fails, and lines stay editable', async () => {
    const { handlers, open, request, screen } = setUp()
    const cart = open()
    await load(cart)
    const readLines = handlers.read
    handlers.read = () => Promise.reject(new Error('no answer'))
    await cart.change(request('add'))
    await cart.whenIdle()
    expect([cart.needsRead(), screen.editsPaused.value]).toEqual([true, false])

    handlers.read = readLines
    await load(cart)
    expect(cart.needsRead()).toBe(false)
  })

  it('first saves a quantity change that is still waiting', async () => {
    const { log, open, request } = setUp({ quantityDelayMs: 60_000 })
    const cart = open()
    await load(cart)
    log.length = 0

    cart.setQuantity(1, 3)
    await cart.change(request('add'))
    await cart.whenIdle()
    expect(log).toEqual(['quantity 1=3', 'add', 'read'])
  })

  it('first waits for quantity changes and removals on their way', async () => {
    const { log, handlers, open, request } = setUp()
    const cart = open()
    await load(cart)
    log.length = 0
    const quantity = pendingRequest()
    const removal = pendingRequest()
    handlers.quantity = () => quantity.done
    handlers.removal = () => removal.done

    cart.setQuantity(1, 3)
    void cart.remove(2)
    const add = cart.change(request('add'))
    quantity.answer()
    await settle()
    expect(log).toEqual(['quantity 1=3', 'remove 2'])

    removal.answer()
    await add
    await cart.whenIdle()
    expect(log).toEqual(['quantity 1=3', 'remove 2', 'add', 'read'])
  })

  it('pauses edits from the moment it is asked for until the cart is read', async () => {
    const { log, handlers, open, request, screen } = setUp()
    const cart = open()
    await load(cart)
    log.length = 0
    const read = pendingRequest()
    const readLines = handlers.read
    handlers.read = () => read.done.then(readLines)

    const tryToEdit = () => {
      cart.setQuantity(1, 9)
      void cart.remove(2)
    }
    const add = cart.change(request('add'))
    expect(screen.editsPaused.value).toBe(true)
    tryToEdit() // before its request is sent
    await settle()
    expect(log).toEqual(['add', 'read'])
    await add
    tryToEdit() // while the cart is read
    read.answer()
    await cart.whenIdle()

    expect(log).toEqual(['add', 'read'])
    expect(screen.lines.value).toEqual([line(1, 2), line(2, 5)])
    expect(screen.editsPaused.value).toBe(false)
  })

  it('stays paused between two waiting in a row', async () => {
    const { open, request, screen } = setUp()
    const cart = open()
    await load(cart)
    const second = pendingRequest()
    const one = cart.change(request('one'))
    const two = cart.change(request('two', second.done))
    await one
    await settle()
    expect([screen.isBusy.value, screen.editsPaused.value]).toEqual([true, true])
    second.answer()
    await two
    await cart.whenIdle()
    expect([screen.isBusy.value, screen.editsPaused.value]).toEqual([false, false])
  })
})

describe('edits', () => {
  it('shows a quantity at once and puts back the saved one when it fails', async () => {
    const { handlers, onEditFailed, open, screen } = setUp()
    const cart = open()
    await load(cart)
    const failure = new Error('refused')
    handlers.quantity = () => Promise.reject(failure)

    cart.setQuantity(1, 7)
    expect(screen.lines.value[0]).toEqual(line(1, 7))
    expect(await cart.saveEdits()).toBe(false)
    expect(screen.lines.value[0]).toEqual(line(1, 2))
    expect(onEditFailed).toHaveBeenCalledExactlyOnceWith('quantity', failure)
    expect(await cart.saveEdits()).toBe(true)
  })

  it('sends waiting quantity changes so they outlive the page when asked', async () => {
    const { log, open } = setUp({ quantityDelayMs: 60_000 })
    const cart = open()
    await load(cart)
    cart.setQuantity(1, 3)
    cart.setQuantity(1, 4)
    expect(await cart.saveEdits({ keepalive: true })).toBe(true)
    expect(log).toEqual(['ready', 'read', 'quantity 1=4 keepalive'])
  })

  it('removes lines without waiting for each other', async () => {
    const { log, handlers, open, screen } = setUp()
    const cart = open()
    await load(cart)
    const removal = pendingRequest()
    handlers.removal = () => removal.done
    const removals = [cart.remove(1), cart.remove(2)]
    await settle()
    expect(log).toEqual(['ready', 'read', 'remove 1', 'remove 2'])
    removal.answer()
    await Promise.all(removals)
    expect(screen.lines.value).toEqual([])
  })

  it('takes a line off the screen once it is removed, and not before shownUntil', async () => {
    const { handlers, open, screen } = setUp()
    const cart = open()
    await load(cart)
    const removal = pendingRequest()
    const shown = pendingRequest()
    handlers.removal = () => removal.done

    const removing = cart.remove(1, shown.done)
    shown.answer() // the shortest time is over, the server hasn't answered
    await settle()
    expect(screen.lines.value).toEqual([line(1, 2), line(2, 5)])

    const second = pendingRequest()
    void cart.remove(2, second.done)
    removal.answer() // line 2 is removed, its shortest time isn't over
    await removing
    await settle()
    expect(screen.lines.value).toEqual([line(2, 5)])
    second.answer()
    await settle()
    expect(screen.lines.value).toEqual([])
  })

  it("drops a removed line's waiting quantity change", async () => {
    const { log, open } = setUp({ quantityDelayMs: 60_000 })
    const cart = open()
    await load(cart)
    cart.setQuantity(1, 3)
    await cart.remove(1)
    await cart.saveEdits()
    expect(log).toEqual(['ready', 'read', 'remove 1'])
  })

  it('keeps a line when removing it fails, then reads the cart', async () => {
    const { log, handlers, onEditFailed, open, screen, server } = setUp()
    const cart = open()
    await load(cart)
    const failure = new Error('refused')
    const read = pendingRequest()
    const readLines = handlers.read
    handlers.removal = () => Promise.reject(failure)
    handlers.read = () => read.done.then(readLines)

    await cart.remove(1)
    expect(screen.lines.value).toEqual([line(1, 2), line(2, 5)])
    expect(onEditFailed).toHaveBeenCalledExactlyOnceWith('removal', failure)

    // It was already removed on another device: it doesn't stay on screen.
    server.lines = [line(2, 5)]
    read.answer()
    await settle()
    expect(log).toEqual(['ready', 'read', 'remove 1', 'read'])
    expect(screen.lines.value).toEqual([line(2, 5)])
  })

  it('keeps only the line whose removal failed, not one removed meanwhile', async () => {
    const { handlers, open, screen } = setUp()
    const cart = open()
    await load(cart)
    const first = pendingRequest()
    handlers.removal = (lineId) => (lineId === 1 ? first.done : Promise.resolve())
    handlers.read = () => new Promise(() => {}) // never corrects the screen

    const removals = [cart.remove(1), cart.remove(2)]
    await settle() // line 2 is gone for good
    first.fail(new Error('refused'))
    await Promise.all(removals)
    expect(screen.lines.value).toEqual([line(1, 2)])
  })

  it('tells whoever waits for the edits that a removal failed', async () => {
    // The checkout waits for the edits before an order: a line whose removal
    // failed is still in the cart, and the order must stop so the customer sees it.
    const { handlers, open } = setUp()
    const cart = open()
    await load(cart)
    const removal = pendingRequest()
    handlers.removal = () => removal.done

    void cart.remove(1)
    await settle()
    const saved = cart.saveEdits()
    removal.fail(new Error('refused'))
    expect(await saved).toBe(false)
    expect(await cart.saveEdits()).toBe(true) // the next order shows what it orders
  })

  it('ignores a line that is not on screen', async () => {
    const { log, open } = setUp()
    const cart = open()
    await load(cart)
    cart.setQuantity(50, 3)
    await cart.remove(50)
    expect(log).toEqual(['ready', 'read'])
  })
})

describe('closing, when the account changes', () => {
  it('never shows a late answer, and leaves the status to the next cart', async () => {
    const { handlers, open, screen } = setUp()
    const read = pendingRequest()
    const readLines = handlers.read
    handlers.read = () => read.done.then(readLines)
    const cart = open()
    const loading = load(cart)
    await settle()

    cart.close()
    screen.lines.value = [line(7, 1)] // the next account's line
    screen.isBusy.value = true
    screen.editsPaused.value = true
    read.answer()
    await loading

    expect(screen.lines.value).toEqual([line(7, 1)])
    expect([screen.isBusy.value, screen.editsPaused.value]).toEqual([true, true])
  })

  it("doesn't send work or edits that were still waiting", async () => {
    const { log, open, request } = setUp({ quantityDelayMs: 60_000 })
    const cart = open()
    await load(cart)
    log.length = 0
    const first = pendingRequest()
    cart.setQuantity(1, 3)
    cart.close()
    const add = cart.change(request('add', first.done))
    expect(await cart.saveEdits()).toBe(true)
    await expect(add).rejects.toBeInstanceOf(CartChangeNotSentError)
    await cart.whenIdle()
    cart.setQuantity(2, 9)
    await cart.remove(2)
    expect(log).toEqual([])
  })

  it('drops work queued behind a request that was already sent', async () => {
    const { log, open, request } = setUp()
    const cart = open()
    const first = pendingRequest()
    const sent = cart.change(request('sent', first.done))
    const queued = cart.change(request('queued'))
    await settle()
    cart.close()
    first.answer()
    expect(await sent).toBe('sent')
    await expect(queued).rejects.toBeInstanceOf(CartChangeNotSentError)
    await cart.whenIdle()
    expect(log).toEqual(['sent'])
  })

  it("doesn't bring back or report an edit that fails afterwards", async () => {
    const { handlers, onEditFailed, open, screen } = setUp()
    const cart = open()
    await load(cart)
    const request = pendingRequest()
    handlers.quantity = () => request.done
    handlers.removal = () => request.done
    cart.setQuantity(1, 3)
    const removal = cart.remove(2)
    await settle()

    cart.close()
    screen.lines.value = [line(1, 1)] // the next account's cart
    request.fail(new Error('refused'))
    await removal
    await settle()
    expect(screen.lines.value).toEqual([line(1, 1)])
    expect(onEditFailed).not.toHaveBeenCalled()
  })

  it("doesn't change the next cart's screen when a removal is saved afterwards", async () => {
    const { handlers, open, screen } = setUp()
    const cart = open()
    await load(cart)
    const request = pendingRequest()
    handlers.removal = () => request.done
    const removal = cart.remove(2)
    await settle()

    cart.close()
    screen.lines.value = [line(2, 1)] // the next account's cart
    request.answer()
    await removal
    expect(screen.lines.value).toEqual([line(2, 1)])
  })
})
