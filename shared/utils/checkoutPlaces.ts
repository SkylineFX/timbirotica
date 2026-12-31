import type { ShippingMethod } from '../constants/order'

/**
 * Which saved address or company each part of the order uses, from the
 * checkout's choices, as POST /api/orders takes them. The server reads each id
 * back, scoped to the signed-in account.
 *
 * - Courier: the delivery address. A person's invoice goes to it, or to
 *   another address ("Alta persoana sau adresa").
 * - Pickup: no delivery address. A person's invoice names an address, which
 *   the order keeps as its shipping address, as before the redesign.
 * - A company's invoice names a saved company.
 */
export interface CheckoutPlaces {
  shippingMethod: ShippingMethod
  invoice: 'person' | 'company'
  // a person's invoice with courier: the delivery address or another one
  billingWhere: 'same' | 'other'
  deliveryId: number | null
  billingId: number | null
  companyId: number | null
}

export function checkoutOrderIds(places: CheckoutPlaces) {
  const courier = places.shippingMethod === 'courier'
  const person = places.invoice === 'person'
  return {
    shippingAddressId: courier ? places.deliveryId : person ? places.billingId : null,
    billingSameAsShipping: person,
    billingAddressId: person ? null : places.companyId,
    billingPersonalAddressId:
      person && courier
        ? places.billingWhere === 'other'
          ? places.billingId
          : places.deliveryId
        : null
  }
}

/** Which typed (not yet saved) places the order needs, given the choices. */
export function neededPlaces(
  places: Omit<CheckoutPlaces, 'deliveryId' | 'billingId' | 'companyId'>
) {
  const courier = places.shippingMethod === 'courier'
  const person = places.invoice === 'person'
  return {
    delivery: courier,
    billing: person && (!courier || places.billingWhere === 'other'),
    company: !person
  }
}
