import { eq, and } from 'drizzle-orm'
import { billingAddressSchema } from '~~/shared/schemas/billingAddress'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const id = requireRouteId(event)
  const body = await readBodyWithSchema(event, billingAddressSchema)
  const db = useDrizzle()

  // Ensure address belongs to user
  const address = await db.query.billingAddresses.findFirst({
    where: and(
      eq(tables.billingAddresses.id, id),
      eq(tables.billingAddresses.userId, session.user.id)
    )
  })

  if (!address) {
    throw createError({ statusCode: 404, message: 'Compania nu a fost gasita.' })
  }

  const shouldBeDefault = body.isDefaultBilling ? true : false

  // If this address is being set as default, remove default from others
  if (shouldBeDefault && !address.isDefaultBilling) {
    await db
      .update(tables.billingAddresses)
      .set({ isDefaultBilling: false })
      .where(eq(tables.billingAddresses.userId, session.user.id))
  }

  const updated = await db
    .update(tables.billingAddresses)
    .set({
      companyName: body.companyName,
      cui: body.cui,
      hasRo: body.hasRo,
      onrc: body.onrc || null,
      bankName: body.bankName || null,
      iban: body.iban || null,
      phone: body.phone,
      street: body.street,
      city: body.city,
      county: body.county,
      isDefaultBilling: shouldBeDefault
    })
    .where(
      and(eq(tables.billingAddresses.id, id), eq(tables.billingAddresses.userId, session.user.id))
    )
    .returning()

  return updated[0]
})
