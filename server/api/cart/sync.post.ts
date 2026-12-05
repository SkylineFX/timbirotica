import { parseCartLines } from '~~/shared/schemas/cart'
import { clientTokenSchema } from '~~/shared/utils/clientToken'

export default defineEventHandler(async (event) => {
  const session = await requireSignedIn(event)

  // The guest cart comes from localStorage, so treat every line as untrusted:
  // drop lines with an invalid productId/quantity rather than failing the sync.
  const body = await readBody(event)
  const validLines = parseCartLines(body?.items)
  if (validLines.length === 0) return { success: true }

  const userId = session.user.id
  const db = useDrizzle()

  // Drop products that no longer exist (deleted from the catalog since the guest
  // added them). Inserting them would fail the cart_items foreign key on D1.
  // The lookup is split into queries that fit D1's parameter limit and sent as
  // one batch, so the size of the guest cart doesn't matter.
  const productIds = [...new Set(validLines.map((l) => l.productId))]
  const [firstLookup, ...moreLookups] = buildProductLookups(db, productIds)
  const found = firstLookup ? await db.batch([firstLookup, ...moreLookups]) : []
  const knownIds = new Set(found.flat().map((p) => p.id))
  const items = validLines.filter((l) => knownIds.has(l.productId))
  if (items.length === 0) return { success: true }

  // Add the guest cart to the user's cart, once for the id the browser gave
  // it: the same guest cart sent again adds nothing. If this fails, nothing is
  // saved and the client keeps the guest cart to try again. A missing or
  // damaged id adds the cart without that check, as before ids.
  const token = clientTokenSchema.safeParse(body?.token).data
  const { id: cartId } = await getOrCreateCart(userId)
  await addGuestCart(db, { cartId, lines: items, token })

  return { success: true }
})
