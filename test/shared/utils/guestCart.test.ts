import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'
import {
  addGuestProduct,
  GUEST_CART_KEY,
  moveGuestCart,
  readGuestCart,
  saveGuestCart,
  withoutSentLines
} from '~~/shared/utils/guestCart'

const line = (productId: number, quantity: number) => ({
  id: productId * 1000,
  productId,
  quantity,
  product: { id: productId }
})

let saved: Map<string, string>

beforeEach(() => {
  saved = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key)
  })
})

describe('readGuestCart and saveGuestCart', () => {
  it('reads back what was saved', () => {
    saveGuestCart([line(1, 2), line(2, 1)])
    expect(readGuestCart()).toEqual([line(1, 2), line(2, 1)])
  })

  it('leaves nothing behind for an empty cart', () => {
    saveGuestCart([line(1, 2)])
    saveGuestCart([])
    expect(saved.has(GUEST_CART_KEY)).toBe(false)
    expect(readGuestCart()).toEqual([])
  })

  it.each(['{not json', '"text"', '{"a":1}', 'null', '5'])(
    'reads damaged data as an empty cart: %s',
    (value) => {
      saved.set(GUEST_CART_KEY, value)
      expect(readGuestCart()).toEqual([])
    }
  )

  it('leaves out damaged lines', () => {
    const { product: _, ...noProduct } = line(2, 1)
    const damaged = [null, 'x', noProduct, { ...line(3, 1), quantity: '1' }]
    saved.set(GUEST_CART_KEY, JSON.stringify([line(1, 2), ...damaged]))
    expect(readGuestCart()).toEqual([line(1, 2)])
  })

  it('reads an empty cart when the browser blocks the storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      }
    })
    expect(readGuestCart()).toEqual([])
  })
})

describe('addGuestProduct', () => {
  it('adds a new product at the end', () => {
    const lines = addGuestProduct([line(1, 2)], { id: 5 }, 3)
    expect(lines).toEqual([
      line(1, 2),
      { id: expect.any(Number), productId: 5, quantity: 3, product: { id: 5 } }
    ])
  })

  it('adds to a product already in the cart, which keeps its place and id', () => {
    expect(addGuestProduct([line(1, 2), line(2, 1)], { id: 1 }, 3)).toEqual([
      line(1, 5),
      line(2, 1)
    ])
  })

  it('stops at the maximum, for new and existing products', () => {
    const [fresh] = addGuestProduct([], { id: 1 }, CART_MAX_QUANTITY + 5)
    const [existing] = addGuestProduct([line(1, CART_MAX_QUANTITY - 1)], { id: 1 }, 5)
    expect([fresh?.quantity, existing?.quantity]).toEqual([CART_MAX_QUANTITY, CART_MAX_QUANTITY])
  })

  it('keeps what another tab added since this one was opened', () => {
    // Both tabs opened with an empty cart. Each reads the saved cart first.
    saveGuestCart(addGuestProduct(readGuestCart<{ id: number }>(), { id: 1 }, 1))
    saveGuestCart(addGuestProduct(readGuestCart<{ id: number }>(), { id: 2 }, 1))
    expect(readGuestCart().map(({ productId }) => productId)).toEqual([1, 2])
  })
})

describe('withoutSentLines', () => {
  it('leaves nothing when the cart is still the one that was sent', () => {
    const sent = [line(1, 2), line(2, 1)]
    expect(withoutSentLines(sent, sent)).toEqual([])
  })

  it('keeps what another tab added while the cart was being sent', () => {
    expect(
      withoutSentLines([line(1, 5), line(2, 1), line(3, 4)], [line(1, 2), line(2, 1)])
    ).toEqual([line(1, 3), line(3, 4)])
  })

  it('leaves nothing of a product whose quantity was lowered meanwhile', () => {
    expect(withoutSentLines([line(1, 1)], [line(1, 3)])).toEqual([])
  })

  it('counts every sent line of a repeated product', () => {
    const repeated = [line(1, 1), { ...line(1, 2), id: 7 }]
    expect(withoutSentLines(repeated, repeated)).toEqual([])
  })
})

describe('moveGuestCart', () => {
  it('sends only the product ids and quantities, then leaves nothing saved', async () => {
    saveGuestCart([line(1, 2), line(2, 1)])
    const send = vi.fn(async () => {})
    await moveGuestCart(send)
    expect(send).toHaveBeenCalledExactlyOnceWith([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 1 }
    ])
    expect(saved.has(GUEST_CART_KEY)).toBe(false)
  })

  it('sends nothing for an empty cart', async () => {
    const send = vi.fn(async () => {})
    await moveGuestCart(send)
    expect(send).not.toHaveBeenCalled()
  })

  it('keeps what another tab adds while it is being sent', async () => {
    saveGuestCart([line(1, 2)])
    await moveGuestCart(async () => {
      saveGuestCart([line(1, 3), line(4, 1)])
    })
    expect(readGuestCart()).toEqual([line(1, 1), line(4, 1)])
  })

  it('keeps the cart when sending fails, and the next move sends it', async () => {
    saveGuestCart([line(1, 2)])
    await expect(moveGuestCart(() => Promise.reject(new Error('refused')))).rejects.toThrow(
      'refused'
    )
    expect(readGuestCart()).toEqual([line(1, 2)])

    const send = vi.fn(async () => {})
    await moveGuestCart(send)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('never sends the same lines to two accounts at once', async () => {
    saveGuestCart([line(1, 2)])
    let answer!: () => void
    const answered = new Promise<void>((resolve) => {
      answer = resolve
    })
    const sendToA = vi.fn(() => answered)
    const sendToB = vi.fn(async () => {})
    const moves = [moveGuestCart(sendToA), moveGuestCart(sendToB)]
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(sendToB).not.toHaveBeenCalled()

    answer()
    await Promise.all(moves)
    expect(sendToA).toHaveBeenCalledTimes(1)
    expect(sendToB).not.toHaveBeenCalled()
  })
})
