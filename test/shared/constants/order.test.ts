import { describe, it, expect } from 'vitest'
import {
  amountToFreeShipping,
  getCourierShippingCost,
  getShippingCost,
  computeOrderTotals,
  roundToBani,
  shippingMethodLabel,
  paymentMethodLabel,
  orderPayloadSchema,
  FREE_SHIPPING_THRESHOLD,
  COURIER_SHIPPING_COST,
  ORDER_STATUS_VALUES,
  ORDER_STATUS_TRANSITIONS,
  canChangeOrderStatus,
  nextOrderStatuses
} from '~~/shared/constants/order'

describe('amountToFreeShipping', () => {
  it('gives what the subtotal lacks, to the ban', () => {
    expect(amountToFreeShipping(0)).toBe(FREE_SHIPPING_THRESHOLD)
    expect(amountToFreeShipping(135.62)).toBe(214.38)
    expect(amountToFreeShipping(349.99)).toBe(0.01)
    // 0.1 + 0.2 in lei is 0.30000000000000004; the amount is still exact.
    expect(amountToFreeShipping(0.1 + 0.2)).toBe(349.7)
  })

  it('is 0 at or above the threshold, like getCourierShippingCost', () => {
    expect(amountToFreeShipping(FREE_SHIPPING_THRESHOLD)).toBe(0)
    expect(amountToFreeShipping(392.75)).toBe(0)
    expect(getCourierShippingCost(FREE_SHIPPING_THRESHOLD)).toBe(0)
  })
})

describe('getCourierShippingCost', () => {
  it('charges the flat courier cost below the free-shipping threshold', () => {
    expect(getCourierShippingCost(0)).toBe(COURIER_SHIPPING_COST)
    expect(getCourierShippingCost(FREE_SHIPPING_THRESHOLD - 1)).toBe(COURIER_SHIPPING_COST)
    expect(getCourierShippingCost(349.99)).toBe(COURIER_SHIPPING_COST)
  })

  it('is free at or above the threshold', () => {
    expect(getCourierShippingCost(FREE_SHIPPING_THRESHOLD)).toBe(0)
    expect(getCourierShippingCost(500)).toBe(0)
  })
})

describe('getShippingCost', () => {
  it('applies courier rules for the courier method', () => {
    expect(getShippingCost('courier', 50)).toBe(COURIER_SHIPPING_COST)
    expect(getShippingCost('courier', 250)).toBe(COURIER_SHIPPING_COST)
    expect(getShippingCost('courier', 400)).toBe(0)
  })

  it('is always free for pickup, regardless of subtotal', () => {
    expect(getShippingCost('pickup', 0)).toBe(0)
    expect(getShippingCost('pickup', 5000)).toBe(0)
  })
})

describe('method labels', () => {
  it('maps known shipping/payment methods to Romanian labels', () => {
    expect(shippingMethodLabel('courier')).toBe('Curier')
    expect(shippingMethodLabel('pickup')).toBe('Ridicare personala')
    expect(paymentMethodLabel('transfer')).toBe('Transfer bancar')
    expect(paymentMethodLabel('cash')).toBe('Ramburs')
  })

  it('falls back to the raw value for unknown methods', () => {
    expect(shippingMethodLabel('drone')).toBe('drone')
    expect(paymentMethodLabel('crypto')).toBe('crypto')
  })
})

describe('computeOrderTotals', () => {
  const items = [
    { quantity: 2, price: 50 }, // 100
    { quantity: 1, price: 30 } // 30
  ]

  it('sums line items into the subtotal', () => {
    expect(computeOrderTotals(items, 'pickup').subtotal).toBe(130)
  })

  it('adds courier shipping below the free-shipping threshold', () => {
    const { subtotal, shippingCost, total } = computeOrderTotals(items, 'courier')
    expect(subtotal).toBe(130)
    expect(shippingCost).toBe(COURIER_SHIPPING_COST)
    expect(total).toBe(130 + COURIER_SHIPPING_COST)
  })

  it('gives free courier shipping at or above the threshold', () => {
    const big = [{ quantity: 1, price: FREE_SHIPPING_THRESHOLD }]
    const { shippingCost, total } = computeOrderTotals(big, 'courier')
    expect(shippingCost).toBe(0)
    expect(total).toBe(FREE_SHIPPING_THRESHOLD)
  })

  it('never charges shipping for pickup', () => {
    expect(computeOrderTotals(items, 'pickup').shippingCost).toBe(0)
  })

  it('returns zeroed totals for an empty cart', () => {
    expect(computeOrderTotals([], 'courier')).toEqual({
      subtotal: 0,
      shippingCost: COURIER_SHIPPING_COST,
      total: COURIER_SHIPPING_COST
    })
  })

  it('rounds the totals to whole bani', () => {
    // 3 x 9.99 sums to 29.970000000000002 in floating point
    const { subtotal, total } = computeOrderTotals(
      [
        { quantity: 1, price: 9.99 },
        { quantity: 1, price: 9.99 },
        { quantity: 1, price: 9.99 },
        { quantity: 1, price: 0.1 },
        { quantity: 1, price: 0.2 }
      ],
      'pickup'
    )
    expect(subtotal).toBe(30.27)
    expect(total).toBe(30.27)
  })

  it('gives free shipping to a cart of exactly 350 lei that floating point sums just below it', () => {
    // 209.48 + 84.19 + 56.33 is 349.99999999999994 in floating point
    const cart = [
      { quantity: 1, price: 209.48 },
      { quantity: 1, price: 84.19 },
      { quantity: 1, price: 56.33 }
    ]
    expect(computeOrderTotals(cart, 'courier')).toEqual({
      subtotal: 350,
      shippingCost: 0,
      total: 350
    })
  })

  it('charges shipping one ban below the threshold, and adds quantities exactly', () => {
    expect(computeOrderTotals([{ quantity: 1, price: 349.99 }], 'courier')).toEqual({
      subtotal: 349.99,
      shippingCost: 30,
      total: 379.99
    })
    expect(computeOrderTotals([{ quantity: 3, price: 19.99 }], 'pickup').subtotal).toBe(59.97)
    expect(computeOrderTotals([{ quantity: 3, price: 0.1 }], 'pickup').subtotal).toBe(0.3)
    // 61.6 + 147.89 + 90.82 + 49.69 is 349.99999999999994 in floating point
    const cart = [61.6, 147.89, 90.82, 49.69].map((price) => ({ quantity: 1, price }))
    expect(computeOrderTotals(cart, 'courier').shippingCost).toBe(0)
  })
})

describe('roundToBani', () => {
  it('removes floating-point tails', () => {
    expect(roundToBani(9244.300000000003)).toBe(9244.3)
    expect(roundToBani(0.1 + 0.2)).toBe(0.3)
    expect(roundToBani(199.99999999999997)).toBe(200)
  })
})

describe('orderPayloadSchema', () => {
  const valid = {
    shippingMethod: 'courier',
    paymentMethod: 'transfer',
    billingSameAsShipping: true,
    termsAccepted: true
  }

  it('accepts cart snapshots with the quantity shown, and without it (pages loaded before it was sent)', () => {
    expect(
      orderPayloadSchema.safeParse({
        ...valid,
        priceSnapshots: [{ productId: 1, price: 9.99, quantity: 2 }]
      }).success
    ).toBe(true)
    expect(
      orderPayloadSchema.safeParse({ ...valid, priceSnapshots: [{ productId: 1, price: 9.99 }] })
        .success
    ).toBe(true)
  })

  it('refuses a snapshot quantity that is not a positive whole number', () => {
    expect(
      orderPayloadSchema.safeParse({
        ...valid,
        priceSnapshots: [{ productId: 1, price: 9.99, quantity: 0 }]
      }).success
    ).toBe(false)
    expect(
      orderPayloadSchema.safeParse({
        ...valid,
        priceSnapshots: [{ productId: 1, price: 9.99, quantity: 1.5 }]
      }).success
    ).toBe(false)
  })

  it('accepts a minimal valid payload', () => {
    expect(orderPayloadSchema.safeParse(valid).success).toBe(true)
  })

  it('requires terms to be explicitly accepted (literal true)', () => {
    expect(orderPayloadSchema.safeParse({ ...valid, termsAccepted: false }).success).toBe(false)
  })

  it('rejects unknown shipping/payment methods', () => {
    expect(orderPayloadSchema.safeParse({ ...valid, shippingMethod: 'drone' }).success).toBe(false)
    expect(orderPayloadSchema.safeParse({ ...valid, paymentMethod: 'crypto' }).success).toBe(false)
  })
})

describe('canChangeOrderStatus', () => {
  it('allows the listed status changes', () => {
    for (const method of ['courier', 'pickup']) {
      expect(canChangeOrderStatus('processing', 'confirmed', method)).toBe(true)
      expect(canChangeOrderStatus('processing', 'cancelled', method)).toBe(true)
      expect(canChangeOrderStatus('confirmed', 'cancelled', method)).toBe(true)
      expect(canChangeOrderStatus('confirmed', 'processing', method)).toBe(true)
    }
    expect(canChangeOrderStatus('confirmed', 'shipped', 'courier')).toBe(true)
    expect(canChangeOrderStatus('shipped', 'completed', 'courier')).toBe(true)
    expect(canChangeOrderStatus('confirmed', 'ready', 'pickup')).toBe(true)
    expect(canChangeOrderStatus('ready', 'completed', 'pickup')).toBe(true)
    expect(canChangeOrderStatus('ready', 'cancelled', 'pickup')).toBe(true)
  })

  it('ships only courier orders and makes only pickup orders ready for pickup', () => {
    expect(canChangeOrderStatus('confirmed', 'ready', 'courier')).toBe(false)
    expect(canChangeOrderStatus('confirmed', 'shipped', 'pickup')).toBe(false)
    expect(nextOrderStatuses('confirmed', 'courier')).toEqual([
      'shipped',
      'cancelled',
      'processing'
    ])
    expect(nextOrderStatuses('confirmed', 'pickup')).toEqual(['ready', 'cancelled', 'processing'])
  })

  it('still completes a pickup order shipped before the pickup step existed', () => {
    expect(canChangeOrderStatus('shipped', 'completed', 'pickup')).toBe(true)
  })

  it('refuses skipped steps, going back from shipped, and keeping the same status', () => {
    expect(canChangeOrderStatus('processing', 'shipped', 'courier')).toBe(false)
    expect(canChangeOrderStatus('processing', 'ready', 'pickup')).toBe(false)
    expect(canChangeOrderStatus('processing', 'completed', 'courier')).toBe(false)
    expect(canChangeOrderStatus('shipped', 'confirmed', 'courier')).toBe(false)
    expect(canChangeOrderStatus('shipped', 'cancelled', 'courier')).toBe(false)
    expect(canChangeOrderStatus('ready', 'confirmed', 'pickup')).toBe(false)
    expect(canChangeOrderStatus('processing', 'processing', 'courier')).toBe(false)
  })

  it('treats completed and cancelled orders as final', () => {
    for (const to of ORDER_STATUS_VALUES) {
      for (const method of ['courier', 'pickup']) {
        expect(canChangeOrderStatus('completed', to, method)).toBe(false)
        expect(canChangeOrderStatus('cancelled', to, method)).toBe(false)
      }
    }
  })

  it('refuses unknown statuses', () => {
    expect(canChangeOrderStatus('archived', 'processing', 'courier')).toBe(false)
    expect(canChangeOrderStatus('processing', 'archived', 'courier')).toBe(false)
  })

  it('has an entry for every status, pointing only at known statuses', () => {
    expect(Object.keys(ORDER_STATUS_TRANSITIONS).sort()).toEqual([...ORDER_STATUS_VALUES].sort())
    for (const targets of Object.values(ORDER_STATUS_TRANSITIONS)) {
      for (const to of targets) expect(ORDER_STATUS_VALUES).toContain(to)
    }
  })
})
