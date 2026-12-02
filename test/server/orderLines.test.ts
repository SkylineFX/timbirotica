import { describe, it, expect } from 'vitest'
import { orderLineView, type SavedOrderLine } from '~~/server/utils/orderLines'

// The product as it is today: renamed, with a new code and photos.
const today = {
  name: 'Agenda EGO 2027',
  slug: 'agenda-ego',
  sku: 'EGO-NOU',
  images: ['/uploads/products/nou.jpg', '/uploads/products/nou-2.jpg'],
  category: { slug: 'agende' }
}

const line = (saved: Partial<SavedOrderLine> = {}): SavedOrderLine => ({
  id: 1,
  productId: 7,
  quantity: 3,
  priceAtBuy: 0.1,
  productName: 'Agenda EGO 2026',
  productSku: 'EGO-VECHI',
  productImage: '/uploads/products/vechi.jpg',
  product: today,
  ...saved
})

describe('orderLineView', () => {
  it('shows what the product was when the order was placed, not what it is today', () => {
    expect(orderLineView(line())).toEqual({
      id: 1,
      productId: 7,
      quantity: 3,
      priceAtBuy: 0.1,
      lineTotal: 0.3,
      name: 'Agenda EGO 2026',
      sku: 'EGO-VECHI',
      image: '/uploads/products/vechi.jpg',
      recorded: true,
      link: '/c/agende/agenda-ego'
    })
  })

  it("keeps a line saved without a photo without one, instead of today's photo", () => {
    expect(orderLineView(line({ productImage: null })).image).toBeNull()
  })

  it('keeps the saved details of a product no longer in the catalog, without a link', () => {
    const view = orderLineView(line({ product: null }))
    expect(view).toMatchObject({ name: 'Agenda EGO 2026', recorded: true, link: null })
  })

  it("shows today's details for an order placed before they were saved, and says so", () => {
    const view = orderLineView(line({ productName: null, productSku: null, productImage: null }))
    expect(view).toMatchObject({
      name: 'Agenda EGO 2027',
      sku: 'EGO-NOU',
      image: '/uploads/products/nou.jpg',
      recorded: false,
      link: '/c/agende/agenda-ego'
    })
  })

  it('names a product from such an order that is no longer in the catalog by its id', () => {
    const view = orderLineView(
      line({ productName: null, productSku: null, productImage: null, product: null })
    )
    expect(view).toMatchObject({
      name: 'Produs #7, nu mai este in catalog',
      sku: null,
      image: null,
      recorded: false,
      link: null
    })
  })

  it('links a product without a category through /c/toate', () => {
    const view = orderLineView(line({ product: { ...today, category: null } }))
    expect(view.link).toBe('/c/toate/agenda-ego')
  })
})
