import { describe, expect, it } from 'vitest'
import {
  customerCancelNotice,
  customerStatusNotice,
  orderEmailData,
  type OrderEmailSource
} from '~~/server/utils/orderEmailContent'
import { CUSTOMER_EMAIL_STATUSES, ORDER_STATUS_VALUES } from '~~/shared/constants/order'

// The order endpoint saves the address rows as JSON snapshots; the emails are
// read back from those, so an email sent again says what the first one said.
const home = {
  id: 1,
  firstName: 'Ana',
  lastName: 'Pop',
  phone: '0700000001',
  street: 'Strada Lunga 1',
  city: 'Brasov',
  county: 'Brasov'
}
const office = { ...home, id: 2, firstName: 'Ion', phone: '0700000002', street: 'Strada Scurta 2' }
const company = {
  id: 3,
  companyName: 'Firma SRL',
  cui: '123',
  hasRo: true,
  onrc: 'J08/1/2020',
  bankName: 'Banca',
  iban: 'RO00BANK',
  phone: '0700000003',
  street: 'Bulevardul 3',
  city: 'Cluj-Napoca',
  county: 'Cluj'
}
const user = { firstName: 'Contul', lastName: 'Meu', email: 'ana@example.com', phone: '0799999999' }

const source = (
  shippingMethod: 'courier' | 'pickup',
  shipping: object | null,
  billing: object | null
): OrderEmailSource => {
  const shippingAddressSnapshot = JSON.stringify(shipping ?? {})
  return {
    orderNumber: 'ABCD1234',
    createdAt: new Date('2026-12-05T10:00:00Z'),
    paymentMethod: 'transfer',
    shippingMethod,
    shippingCost: 20,
    total: 50,
    vatRate: 21,
    shippingAddressSnapshot,
    billingAddressSnapshot: billing ? JSON.stringify(billing) : shippingAddressSnapshot,
    user,
    lines: [{ name: 'Pix', quantity: 3, priceAtBuy: 10 }]
  }
}

const homeAsBilling = {
  firstName: 'Ana',
  lastName: 'Pop',
  address: 'Strada Lunga 1',
  city: 'Brasov',
  county: 'Brasov'
}
const homeAsDelivery = {
  fullName: 'Ana Pop',
  address: 'Strada Lunga 1',
  city: 'Brasov',
  county: 'Brasov',
  phone: '0700000001'
}
const companyAsBilling = {
  companyName: 'Firma SRL',
  cui: 'RO123',
  onrc: 'J08/1/2020',
  bankName: 'Banca',
  iban: 'RO00BANK',
  address: 'Bulevardul 3',
  city: 'Cluj-Napoca',
  county: 'Cluj'
}

describe('orderEmailData', () => {
  it('a courier order billed to its delivery address', () => {
    const { email, proforma } = orderEmailData(source('courier', home, null))
    expect(email).toMatchObject({
      customerName: 'Ana',
      customerFullName: 'Ana Pop',
      customerEmail: 'ana@example.com',
      customerPhone: '0700000001',
      orderDate: '2026-12-05T10:00:00.000Z',
      items: [{ name: 'Pix', quantity: 3, price: 10 }],
      shippingAddress: homeAsDelivery,
      billingAddress: homeAsBilling
    })
    expect(proforma.customer).toMatchObject({
      type: 'individual',
      name: 'Ana Pop',
      address: 'Strada Lunga 1'
    })
    expect(proforma.items).toEqual([{ name: 'Pix', quantity: 3, priceAtBuy: 10 }])
  })

  it('a courier order billed to another personal address', () => {
    const { email, proforma } = orderEmailData(source('courier', home, office))
    // The greeting names whoever the order goes to, not whoever pays.
    expect(email.customerName).toBe('Ana')
    expect(email.customerFullName).toBe('Ana Pop')
    expect(email.shippingAddress).toEqual(homeAsDelivery)
    expect(email.billingAddress).toEqual({
      ...homeAsBilling,
      firstName: 'Ion',
      address: 'Strada Scurta 2'
    })
    expect(email.customerPhone).toBe('0700000002')
    expect(proforma.customer).toMatchObject({ type: 'individual', name: 'Ion Pop' })
  })

  it('a courier order billed to a company', () => {
    const { email, proforma } = orderEmailData(source('courier', home, company))
    expect(email.shippingAddress).toEqual(homeAsDelivery)
    expect(email.billingAddress).toEqual(companyAsBilling)
    expect(email.customerPhone).toBe('0700000003')
    expect(proforma.customer).toMatchObject({ type: 'company', name: 'Firma SRL', cui: 'RO123' })
  })

  it('a pickup order billed to a person has no delivery address', () => {
    const { email } = orderEmailData(source('pickup', home, null))
    expect(email.shippingAddress).toBeUndefined()
    expect(email.billingAddress).toEqual(homeAsBilling)
    expect(email.customerName).toBe('Ana')
  })

  it("a pickup order billed to a company uses the account's names and phone", () => {
    const { email } = orderEmailData(source('pickup', null, { ...company, phone: '' }))
    expect(email).toMatchObject({
      customerName: 'Contul',
      customerFullName: 'Contul Meu',
      customerPhone: '0799999999',
      shippingAddress: undefined,
      billingAddress: companyAsBilling
    })
  })
})

describe('customerStatusNotice', () => {
  const notice = (
    status: (typeof ORDER_STATUS_VALUES)[number],
    shippingMethod = 'courier',
    paymentMethod = 'transfer'
  ) => customerStatusNotice({ orderNumber: 'ABCD1234', status, shippingMethod, paymentMethod })

  it('writes an email for exactly the statuses that send one', () => {
    for (const status of ORDER_STATUS_VALUES) {
      expect(notice(status) !== null).toBe(CUSTOMER_EMAIL_STATUSES.includes(status))
    }
  })

  it('names the order in the subject and the text', () => {
    for (const status of CUSTOMER_EMAIL_STATUSES) {
      const text = notice(status, status === 'ready' ? 'pickup' : 'courier')!
      expect(text.subject).toContain('#ABCD1234')
      expect(text.paragraphs[0]).toContain('#ABCD1234')
    }
  })

  it('says what comes next for each delivery method', () => {
    expect(notice('confirmed', 'courier')!.paragraphs.join(' ')).toContain('curierului')
    expect(notice('confirmed', 'pickup')!.paragraphs.join(' ')).toContain('gata de ridicare')
  })

  it('mentions paying in cash only for cash orders', () => {
    expect(notice('shipped', 'courier', 'cash')!.paragraphs.join(' ')).toContain('numerar')
    expect(notice('shipped', 'courier', 'transfer')!.paragraphs.join(' ')).not.toContain('numerar')
    expect(notice('ready', 'pickup', 'cash')!.paragraphs.join(' ')).toContain('numerar')
  })
})

describe('customerCancelNotice', () => {
  it('tells the admin who cancelled which order', () => {
    const text = customerCancelNotice({
      orderNumber: 'ABCD1234',
      createdAt: new Date('2026-12-05T10:00:00Z'),
      total: 50,
      customerName: 'Ana Pop',
      customerEmail: 'ana@example.com'
    })
    expect(text.subject).toBe('Comanda #ABCD1234 a fost anulată de client')
    expect(text.paragraphs[0]).toContain('Ana Pop (ana@example.com) a anulat comanda #ABCD1234')
  })
})
