import { describe, it, expect } from 'vitest'
import {
  cartAddFailureText,
  CartChangeNotSentError,
  combineCartLines,
  nextCartQuantity,
  sameCartQuantities
} from '~~/shared/utils/cart'
import { CART_MAX_QUANTITY } from '~~/shared/schemas/cart'

describe('combineCartLines', () => {
  it('adds up repeated products and keeps the order they first came in', () => {
    expect(
      combineCartLines([
        { productId: 3, quantity: 1 },
        { productId: 1, quantity: 2 },
        { productId: 3, quantity: 4 }
      ])
    ).toEqual([
      { productId: 3, quantity: 5 },
      { productId: 1, quantity: 2 }
    ])
  })

  it('returns nothing for no lines', () => {
    expect(combineCartLines([])).toEqual([])
  })
})

describe('nextCartQuantity', () => {
  it('ignores an emptied field', () => {
    expect(nextCartQuantity(Number(undefined), 3)).toBeNull()
    expect(nextCartQuantity(Number(''), 3)).toBe(0) // Number('') is 0, which removes
    expect(nextCartQuantity(Infinity, 3)).toBeNull()
  })

  it('ignores the quantity the line already has', () => {
    expect(nextCartQuantity(3, 3)).toBeNull()
    expect(nextCartQuantity(CART_MAX_QUANTITY + 5, CART_MAX_QUANTITY)).toBeNull()
  })

  it('caps at the cart maximum and drops fractions', () => {
    expect(nextCartQuantity(999, 3)).toBe(CART_MAX_QUANTITY)
    expect(nextCartQuantity(4.7, 3)).toBe(4)
  })

  it('returns 0 to remove the line', () => {
    expect(nextCartQuantity(0, 3)).toBe(0)
    expect(nextCartQuantity(-2, 3)).toBe(0)
  })
})

describe('sameCartQuantities', () => {
  const cart = [
    { productId: 1, quantity: 2 },
    { productId: 2, quantity: 1 }
  ]

  it('matches the same products and quantities, in any order', () => {
    expect(sameCartQuantities(cart, [...cart].reverse())).toBe(true)
    expect(sameCartQuantities([], [])).toBe(true)
  })

  it('adds up two rows of one product', () => {
    expect(
      sameCartQuantities(
        [{ productId: 1, quantity: 5 }],
        [
          { productId: 1, quantity: 2 },
          { productId: 1, quantity: 3 }
        ]
      )
    ).toBe(true)
  })

  it('tells a changed quantity, an extra product and a missing one apart', () => {
    expect(
      sameCartQuantities(cart, [
        { productId: 1, quantity: 5 },
        { productId: 2, quantity: 1 }
      ])
    ).toBe(false)
    expect(sameCartQuantities(cart, [...cart, { productId: 3, quantity: 1 }])).toBe(false)
    expect(sameCartQuantities(cart, [cart[0]!])).toBe(false)
  })
})

describe('cartAddFailureText', () => {
  it('gives the message the server answered with', () => {
    const error = {
      response: {},
      statusCode: 409,
      data: { message: 'Produsul nu este disponibil.' }
    }
    expect(cartAddFailureText(error)).toBe('Produsul nu este disponibil.')
    expect(cartAddFailureText({ response: {}, statusCode: 500 })).toBeUndefined()
  })

  it('says that nothing was added when the change was never sent', () => {
    expect(cartAddFailureText(new CartChangeNotSentError('The account changed'))).toBe(
      'Contul s-a schimbat, iar produsele nu au fost adaugate.'
    )
  })

  it('asks to check the cart when there was no answer', () => {
    const text = 'Serverul nu a raspuns. Verifica cosul inainte sa adaugi din nou.'
    expect(cartAddFailureText({ statusCode: undefined })).toBe(text)
    expect(cartAddFailureText(new DOMException('stopped', 'TimeoutError'))).toBe(text)
  })
})
