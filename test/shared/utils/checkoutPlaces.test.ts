import { describe, expect, it } from 'vitest'
import { checkoutOrderIds, neededPlaces } from '../../../shared/utils/checkoutPlaces'
import { fieldErrors } from '../../../shared/utils/fieldErrors'
import { addressFormSchema } from '../../../shared/schemas/address'

const ids = { deliveryId: 1, billingId: 2, companyId: 3 }

describe('checkoutOrderIds', () => {
  it('courier, person, same address: the invoice goes to the delivery address', () => {
    expect(
      checkoutOrderIds({
        shippingMethod: 'courier',
        invoice: 'person',
        billingWhere: 'same',
        ...ids
      })
    ).toEqual({
      shippingAddressId: 1,
      billingSameAsShipping: true,
      billingAddressId: null,
      billingPersonalAddressId: 1
    })
  })

  it('courier, person, another address: the invoice goes to that one', () => {
    expect(
      checkoutOrderIds({
        shippingMethod: 'courier',
        invoice: 'person',
        billingWhere: 'other',
        ...ids
      })
    ).toMatchObject({ shippingAddressId: 1, billingPersonalAddressId: 2 })
  })

  it('courier, company: the delivery address and the company', () => {
    expect(
      checkoutOrderIds({
        shippingMethod: 'courier',
        invoice: 'company',
        billingWhere: 'other',
        ...ids
      })
    ).toEqual({
      shippingAddressId: 1,
      billingSameAsShipping: false,
      billingAddressId: 3,
      billingPersonalAddressId: null
    })
  })

  it("pickup, person: the invoice's address is the order's address", () => {
    expect(
      checkoutOrderIds({
        shippingMethod: 'pickup',
        invoice: 'person',
        billingWhere: 'same',
        ...ids
      })
    ).toEqual({
      shippingAddressId: 2,
      billingSameAsShipping: true,
      billingAddressId: null,
      billingPersonalAddressId: null
    })
  })

  it('pickup, company: only the company', () => {
    expect(
      checkoutOrderIds({
        shippingMethod: 'pickup',
        invoice: 'company',
        billingWhere: 'same',
        ...ids
      })
    ).toEqual({
      shippingAddressId: null,
      billingSameAsShipping: false,
      billingAddressId: 3,
      billingPersonalAddressId: null
    })
  })
})

describe('neededPlaces', () => {
  it('asks only for the places the choices use', () => {
    expect(
      neededPlaces({ shippingMethod: 'courier', invoice: 'person', billingWhere: 'same' })
    ).toEqual({ delivery: true, billing: false, company: false })
    expect(
      neededPlaces({ shippingMethod: 'courier', invoice: 'person', billingWhere: 'other' })
    ).toEqual({ delivery: true, billing: true, company: false })
    expect(
      neededPlaces({ shippingMethod: 'pickup', invoice: 'person', billingWhere: 'same' })
    ).toEqual({ delivery: false, billing: true, company: false })
    expect(
      neededPlaces({ shippingMethod: 'pickup', invoice: 'company', billingWhere: 'other' })
    ).toEqual({ delivery: false, billing: false, company: true })
  })
})

describe('fieldErrors', () => {
  it("gives each refused field's first message", () => {
    const errors = fieldErrors(addressFormSchema, {
      firstName: 'Ana',
      lastName: '',
      phone: '0722 123 456',
      county: undefined,
      city: '',
      street: 'Str',
      postalCode: ''
    })
    expect(Object.keys(errors).sort()).toEqual(['city', 'county', 'lastName', 'street'])
    expect(errors.street).toBe('Adresa trebuie sa aiba minim 5 caractere')
  })

  it('is empty for a valid value', () => {
    expect(
      fieldErrors(addressFormSchema, {
        firstName: 'Ana',
        lastName: 'Pop',
        phone: '0722 123 456',
        county: 'Cluj',
        city: 'Cluj-Napoca',
        street: 'Strada Lunga 1',
        postalCode: ''
      })
    ).toEqual({})
  })
})
