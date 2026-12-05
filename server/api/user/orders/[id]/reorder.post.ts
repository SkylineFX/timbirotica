import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { CART_SYNC_MAX_PRODUCTS, productIdSchema } from '~~/shared/schemas/cart'

const bodySchema = z
  .object(
    {
      // true: the order's products replace the cart; false: they are added to it.
      replace: z.boolean({ error: 'Date invalide.' }).default(false),
      // The products the customer chose after the check (reorder.get.ts).
      // Without it, all of the order's products.
      productIds: z
        .array(productIdSchema, { error: 'Date invalide.' })
        .max(CART_SYNC_MAX_PRODUCTS, 'Date invalide.')
        .optional()
    },
    { error: 'Date invalide.' }
  )
  .default({ replace: false })

// "Comanda din nou": puts the products of one of the customer's orders back into
// their cart, in one request (server/utils/cartReorder.ts).
export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const id = requireRouteId(event, 'ID comanda invalid.')

  const { replace, productIds } = await readBodyWithSchema(event, bodySchema)
  const db = useDrizzle()

  const order = await db.query.orders.findFirst({
    where: and(eq(tables.orders.id, id), eq(tables.orders.userId, session.user.id)),
    columns: { id: true }
  })

  if (!order) {
    throw createError({ statusCode: 404, message: 'Comanda nu a fost gasita.' })
  }

  const lines = await db
    .select({ productId: tables.orderItems.productId, quantity: tables.orderItems.quantity })
    .from(tables.orderItems)
    .where(eq(tables.orderItems.orderId, id))

  if (lines.length === 0) return { added: 0, skipped: [] }

  const { id: cartId } = await getOrCreateCart(session.user.id)
  return reorderIntoCart(db, { cartId, lines, replace, productIds })
})
