import { z } from 'zod'
import { cartQuantitySchema, productIdSchema } from '~~/shared/schemas/cart'

const addToCartSchema = z.object(
  {
    productId: productIdSchema,
    quantity: cartQuantitySchema.default(1)
  },
  { error: 'Date invalide.' }
)

export default defineEventHandler(async (event) => {
  const session = await requireSignedIn(event)

  const { productId, quantity } = await readBodyWithSchema(event, addToCartSchema)
  const userId = session.user.id
  const db = useDrizzle()

  const product = await db.query.products.findFirst({
    where: eq(tables.products.id, productId),
    columns: { id: true, stock: true, name: true }
  })
  if (!product) {
    throw createError({ statusCode: 404, message: 'Produsul nu exista.' })
  }
  if (product.stock <= 0) {
    throw createError({
      statusCode: 409,
      message: `Produsul "${product.name}" nu este disponibil.`
    })
  }

  const { id: cartId } = await getOrCreateCart(userId)
  await addCartLines(db, { cartId, lines: [{ productId, quantity }] })

  return { success: true }
})
