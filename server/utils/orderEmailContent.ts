import { COMPANY } from './company'
import {
  parseSnapshot,
  proformaCustomerFromSnapshots,
  type BillingSnapshot,
  type ProformaInput,
  type ShippingSnapshot
} from './proforma'
import type { OrderEmailData } from './email'
import type { OrderStatus } from '~~/shared/constants/order'
import { formatRon, formatShopDateTime } from '~~/shared/utils/format'

// What the order emails say, worked out from a saved order without sending
// anything, so it can be tested. orderEmails.ts sends them.

/** A saved order, as the order emails need it. */
export interface OrderEmailSource {
  orderNumber: string
  createdAt: Date
  paymentMethod: string
  shippingMethod: string
  shippingCost: number
  total: number
  vatRate: number
  shippingAddressSnapshot: string | null
  billingAddressSnapshot: string | null
  user: { firstName: string; lastName: string; email: string; phone: string | null }
  lines: Array<{ name: string; quantity: number; priceAtBuy: number }>
}

/**
 * The confirmation and admin emails of an order, and its proforma, read from
 * the order's saved address snapshots. The shipping snapshot is the delivery or
 * personal address (empty for a pickup order billed to a company). The billing
 * snapshot is the company, the other personal address picked under "Persoana
 * fizica", or a copy of the shipping one. So an email sent again later says
 * what the first one said.
 */
export function orderEmailData(source: OrderEmailSource): {
  email: Omit<OrderEmailData, 'attachment'>
  proforma: ProformaInput
} {
  const shipping = parseSnapshot<ShippingSnapshot>(source.shippingAddressSnapshot) ?? {}
  const billing = parseSnapshot<BillingSnapshot & ShippingSnapshot>(source.billingAddressSnapshot)
  const { user } = source
  const personal = billing?.street ? billing : shipping

  const email: Omit<OrderEmailData, 'attachment'> = {
    orderNumber: source.orderNumber,
    customerName: shipping.firstName || user.firstName || 'Client',
    customerFullName:
      `${shipping.firstName || user.firstName || ''} ${shipping.lastName || user.lastName || ''}`.trim() ||
      'Client',
    customerEmail: user.email,
    // The order's contact phone is the billing source's (company, other
    // personal address, or the shipping one), then the account's.
    customerPhone: billing?.phone || user.phone || '',
    orderDate: source.createdAt.toISOString(),
    paymentMethod: source.paymentMethod,
    shippingMethod: source.shippingMethod,
    total: source.total,
    shippingCost: source.shippingCost,
    items: source.lines.map((line) => ({
      name: line.name,
      quantity: line.quantity,
      price: line.priceAtBuy
    })),
    // Only a courier order has a delivery address.
    shippingAddress:
      source.shippingMethod === 'courier' && shipping.street
        ? {
            fullName: `${shipping.firstName || ''} ${shipping.lastName || ''}`.trim(),
            address: shipping.street || '',
            city: shipping.city || '',
            county: shipping.county || '',
            phone: shipping.phone || ''
          }
        : undefined,
    billingAddress: billing?.companyName
      ? {
          companyName: billing.companyName,
          cui: (billing.hasRo ? 'RO' : '') + (billing.cui || ''),
          onrc: billing.onrc || '',
          bankName: billing.bankName || '',
          iban: billing.iban || '',
          address: billing.street || '',
          city: billing.city || '',
          county: billing.county || ''
        }
      : personal.street
        ? {
            firstName: personal.firstName || '',
            lastName: personal.lastName || '',
            address: personal.street || '',
            city: personal.city || '',
            county: personal.county || ''
          }
        : undefined
  }

  const proforma: ProformaInput = {
    orderNumber: source.orderNumber,
    orderDate: source.createdAt,
    paymentMethod: source.paymentMethod,
    shippingMethod: source.shippingMethod,
    shippingCost: source.shippingCost,
    total: source.total,
    vatRate: source.vatRate,
    items: source.lines,
    customer: proformaCustomerFromSnapshots(
      source.billingAddressSnapshot,
      source.shippingAddressSnapshot,
      user
    )
  }

  return { email, proforma }
}

/** A short order email: its subject, heading and paragraphs, and the text of its one button. */
export interface OrderNotice {
  subject: string
  heading: string
  paragraphs: string[]
  buttonText: string
}

/**
 * The email a customer gets when an admin changes their order's status, or
 * null for a status that sends none (see CUSTOMER_EMAIL_STATUSES).
 */
export function customerStatusNotice(order: {
  orderNumber: string
  status: OrderStatus
  shippingMethod: string
  paymentMethod: string
}): OrderNotice | null {
  const number = `#${order.orderNumber}`
  const pickup = order.shippingMethod === 'pickup'
  const cash = order.paymentMethod === 'cash'
  const buttonText = 'Vezi comenzile tale'
  switch (order.status) {
    case 'confirmed':
      return {
        subject: `Comanda ${number} a fost confirmată`,
        heading: 'Comanda ta a fost confirmată',
        paragraphs: pickup
          ? [
              `Am confirmat comanda ta cu numărul ${number} și o pregătim.`,
              'Îți scriem din nou când este gata de ridicare.'
            ]
          : [
              `Am confirmat comanda ta cu numărul ${number} și o pregătim pentru expediere.`,
              'Îți scriem din nou când o predăm curierului.'
            ],
        buttonText
      }
    case 'shipped':
      return {
        subject: `Comanda ${number} a fost expediată`,
        heading: 'Comanda ta a fost expediată',
        paragraphs: [
          `Am predat comanda ta cu numărul ${number} curierului. Curierul te va contacta pentru livrare.`,
          ...(cash ? ['Plata se face la livrare, în numerar.'] : [])
        ],
        buttonText
      }
    case 'ready':
      return {
        subject: `Comanda ${number} este gata de ridicare`,
        heading: 'Comanda ta este gata de ridicare',
        paragraphs: [
          `Comanda ta cu numărul ${number} te așteaptă la sediul nostru: ${COMPANY.address}.`,
          `Te rugăm să ne suni înainte să vii, la ${COMPANY.phone} (luni–vineri, 09:00–18:00).`,
          ...(cash ? ['Plata se face la ridicare, în numerar.'] : [])
        ],
        buttonText
      }
    case 'cancelled':
      return {
        subject: `Comanda ${number} a fost anulată`,
        heading: 'Comanda ta a fost anulată',
        paragraphs: [
          `Comanda ta cu numărul ${number} a fost anulată.`,
          `Dacă ai întrebări, ne poți scrie din pagina de contact a magazinului sau ne poți suna la ${COMPANY.phone}.`
        ],
        buttonText
      }
    default:
      return null
  }
}

/** The email the admin gets when a customer cancels their own order. */
export function customerCancelNotice(order: {
  orderNumber: string
  createdAt: Date
  total: number
  customerName: string
  customerEmail: string
}): OrderNotice {
  return {
    subject: `Comanda #${order.orderNumber} a fost anulată de client`,
    heading: 'Comandă anulată de client',
    paragraphs: [
      `${order.customerName} (${order.customerEmail}) a anulat comanda #${order.orderNumber}, de ${formatRon(order.total)}, plasată pe ${formatShopDateTime(order.createdAt)}.`
    ],
    buttonText: 'Vezi comenzile'
  }
}
