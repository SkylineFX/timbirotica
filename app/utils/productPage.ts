/**
 * A product's page, /c/<category slug>/<product slug>, for a link. A product
 * without a category gets "toate", like the sitemap and the order lines; the
 * page then moves the visitor to the right address.
 */
export function productPage(product: { slug: string; category?: { slug: string } | null }) {
  return {
    name: 'c-category-slug' as const,
    params: { category: product.category?.slug ?? 'toate', slug: product.slug }
  }
}
