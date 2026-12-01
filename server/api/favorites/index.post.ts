import { z } from 'zod'
import { productIdSchema } from '~~/shared/schemas/cart'

const addToFavoritesSchema = z.object({ productId: productIdSchema }, { error: 'Date invalide.' })

export default defineEventHandler(async (event) => {
  const session = await requireSignedIn(event)

  const { productId } = await readBodyWithSchema(event, addToFavoritesSchema)
  const userId = session.user.id
  const db = useDrizzle()

  // Without this, an unknown product id fails the foreign key with a 500.
  const product = await db.query.products.findFirst({
    where: eq(tables.products.id, productId),
    columns: { id: true }
  })
  if (!product) {
    throw createError({ statusCode: 404, message: 'Produsul nu a fost gasit.' })
  }

  // The client shows the favorite at once under a temporary id and needs the
  // real one to remove it later.
  return { success: true, id: await saveFavorite(db, { userId, productId }) }
})
