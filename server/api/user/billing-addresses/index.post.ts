import { eq } from 'drizzle-orm'
import { billingAddressSchema } from '~~/shared/schemas/billingAddress'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const body = await readBodyWithSchema(event, billingAddressSchema)
  const db = useDrizzle()
  await requireAcceptedPlace(db, body)

  // Find existing addresses to check if we should auto-default
  const existingAddresses = await db.query.billingAddresses.findMany({
    where: eq(tables.billingAddresses.userId, session.user.id)
  })

  const isFirstAddress = existingAddresses.length === 0
  const shouldBeDefault = isFirstAddress || body.isDefaultBilling ? true : false

  const insert = db
    .insert(tables.billingAddresses)
    .values({
      userId: session.user.id,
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
      isDefaultBilling: shouldBeDefault,
      createdAt: new Date()
    })
    .returning()

  // The old default is cleared in the same batch, so a failure can't leave the
  // account without one.
  const [created] =
    shouldBeDefault && !isFirstAddress
      ? (
          await db.batch([
            db
              .update(tables.billingAddresses)
              .set({ isDefaultBilling: false })
              .where(eq(tables.billingAddresses.userId, session.user.id)),
            insert
          ])
        )[1]
      : await insert

  return created
})
