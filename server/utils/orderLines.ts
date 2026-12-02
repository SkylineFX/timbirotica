// How a saved order line is shown. The customer's and the admin's order lists
// and both proforma downloads read lines through orderLineView, so they agree.
//
// A line keeps what its product was when the order was placed (product_name,
// product_sku, product_image: the order_items_snapshot trigger saves them).
// Lines saved before that existed have none, so they show the product's current
// name and photo, marked `recorded: false`: they aren't the order's history.

import { fromBani, toBani } from '~~/shared/utils/money'

/** The product columns orderLineView reads. Order queries select only these. */
export const ORDER_LINE_PRODUCT_COLUMNS = {
  name: true,
  slug: true,
  sku: true,
  images: true
} as const

export interface SavedOrderLine {
  id: number
  productId: number
  quantity: number
  priceAtBuy: number
  productName: string | null
  productSku: string | null
  productImage: string | null
  /** The product today. Null when it's no longer in the catalog. */
  product: {
    name: string
    slug: string
    sku: string | null
    images: string[] | null
    category?: { slug: string } | null
  } | null
}

export interface OrderLineView {
  id: number
  productId: number
  quantity: number
  /** Price per unit, VAT included, when the order was placed. */
  priceAtBuy: number
  /** priceAtBuy times quantity, worked out in bani. */
  lineTotal: number
  name: string
  sku: string | null
  /** The first photo's address, or null to show the placeholder. */
  image: string | null
  /**
   * Whether name, SKU and photo are the ones saved with the order. False for an
   * order placed before they were saved: they are the product's current ones.
   */
  recorded: boolean
  /** The product's page today, or null when it's no longer in the catalog. */
  link: string | null
}

export function orderLineView(line: SavedOrderLine): OrderLineView {
  const { product } = line
  const shown = {
    id: line.id,
    productId: line.productId,
    quantity: line.quantity,
    priceAtBuy: line.priceAtBuy,
    lineTotal: fromBani(toBani(line.priceAtBuy) * line.quantity),
    link: product ? `/c/${product.category?.slug ?? 'toate'}/${product.slug}` : null
  }
  if (line.productName !== null) {
    return {
      ...shown,
      name: line.productName,
      sku: line.productSku,
      image: line.productImage,
      recorded: true
    }
  }
  return {
    ...shown,
    name: product?.name ?? `Produs #${line.productId}, nu mai este in catalog`,
    sku: product?.sku ?? null,
    image: product?.images?.[0] ?? null,
    recorded: false
  }
}
