import { eq } from 'drizzle-orm'
import { profileSchema } from '~~/shared/schemas/auth'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const body = await readBodyWithSchema(event, profileSchema)
  const db = useDrizzle()

  const [updatedUser] = await db
    .update(tables.users)
    .set({
      firstName: body.firstName,
      lastName: body.lastName,
      phone: body.phone || null
    })
    .where(eq(tables.users.id, session.user.id))
    .returning({
      id: tables.users.id,
      firstName: tables.users.firstName,
      lastName: tables.users.lastName,
      phone: tables.users.phone,
      email: tables.users.email
    })

  if (!updatedUser) {
    throw createError({ statusCode: 404, message: 'Utilizatorul nu a fost gasit.' })
  }

  await saveUserSession(event, {
    user: {
      id: updatedUser.id,
      firstName: updatedUser.firstName,
      lastName: updatedUser.lastName,
      role: session.user.role
    }
  })

  return updatedUser
})
