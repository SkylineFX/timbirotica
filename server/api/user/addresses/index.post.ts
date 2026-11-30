import { eq } from 'drizzle-orm'
import { addressPayloadSchema } from '~~/shared/schemas/address'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const body = await readBodyWithSchema(event, addressPayloadSchema)
  const db = useDrizzle()
  await requireAcceptedPlace(db, body)

  // Find existing addresses to check if we should auto-default
  const existingAddresses = await db.query.addresses.findMany({
    where: eq(tables.addresses.userId, session.user.id)
  })

  const isFirstAddress = existingAddresses.length === 0
  const shouldBeDefault = isFirstAddress || body.isDefaultShipping ? true : false

  const insert = db
    .insert(tables.addresses)
    .values({
      userId: session.user.id,
      firstName: body.firstName,
      lastName: body.lastName,
      phone: body.phone,
      street: body.street,
      city: body.city,
      county: body.county,
      postalCode: body.postalCode || null,
      isDefaultShipping: shouldBeDefault,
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
              .update(tables.addresses)
              .set({ isDefaultShipping: false })
              .where(eq(tables.addresses.userId, session.user.id)),
            insert
          ])
        )[1]
      : await insert

  return created
})
