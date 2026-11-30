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
  await requireAcceptedPlace(db, body, address)

  const shouldBeDefault = body.isDefaultBilling ? true : false

  const update = db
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

  // The old default is cleared in the same batch, so a failure can't leave the
  // account without one.
  const [updated] =
    shouldBeDefault && !address.isDefaultBilling
      ? (
          await db.batch([
            db
              .update(tables.billingAddresses)
              .set({ isDefaultBilling: false })
              .where(eq(tables.billingAddresses.userId, session.user.id)),
            update
          ])
        )[1]
      : await update

  return updated
})
