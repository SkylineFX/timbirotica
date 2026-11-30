import { eq } from 'drizzle-orm'

export default eventHandler(async (event) => {
  const session = await requireSignedIn(event)
  const db = useDrizzle()

  const user = await db.query.users.findFirst({
    where: eq(tables.users.id, session.user.id),
    columns: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      createdAt: true,
      password: true
    }
  })

  if (!user) {
    throw createError({
      statusCode: 404,
      message: 'Utilizatorul nu a fost gasit.'
    })
  }

  // The hash never leaves the server. The account page only needs to know
  // whether there is one, to offer "Seteaza o parola" to Google-only accounts.
  const { password, ...profile } = user
  return { ...profile, hasPassword: hasOwnPassword(password) }
})
