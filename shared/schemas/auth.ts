import { z } from 'zod'
import {
  emailSchema,
  phoneFormSchema,
  phoneSchema,
  TEXT_MAX,
  tooLong,
  turnstileTokenSchema
} from './text'

// The rules for accounts, used by the pages and by the endpoints, so a form and
// the server always accept the same values and show the same messages.

const PASSWORD_MAX = 128

/** A password someone is choosing: when registering, resetting or changing it. */
export const newPasswordSchema = z
  .string('Parola este obligatorie')
  .min(8, 'Parola trebuie sa aiba cel putin 8 caractere')
  .max(PASSWORD_MAX, tooLong('Parola', PASSWORD_MAX))
  .regex(/[A-Z]/, 'Parola trebuie sa contina cel putin o litera mare')
  .regex(/[0-9]/, 'Parola trebuie sa contina cel putin o cifra')

/**
 * A password that already exists, at sign-in or before changing it. Only the
 * size is limited, far above `newPasswordSchema`: a password chosen before
 * those rules must keep working.
 */
export const existingPasswordSchema = z
  .string('Parola este obligatorie')
  .min(1, 'Parola este obligatorie')
  .max(1000, 'Parola este prea lunga')

// Spaces around a name are removed first, so a name made only of spaces is
// refused instead of being saved empty.
const accountNameSchema = (field: string) =>
  z
    .string(`${field} este obligatoriu`)
    .trim()
    .min(2, `${field} trebuie sa aiba cel putin 2 caractere`)
    .max(TEXT_MAX.name, tooLong(field, TEXT_MAX.name))

const accountNames = {
  firstName: accountNameSchema('Prenumele'),
  lastName: accountNameSchema('Numele')
}

const INVALID_BODY = { error: 'Date invalide.' }

// --- Registration ---

export const registerFormSchema = z
  .object({
    ...accountNames,
    phone: phoneFormSchema,
    email: emailSchema,
    password: newPasswordSchema,
    passwordConfirm: z.string('Confirmarea parolei este obligatorie')
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: 'Parolele nu sunt identice',
    path: ['passwordConfirm']
  })

export const registerPayloadSchema = z.object(
  {
    ...accountNames,
    phone: phoneSchema,
    email: emailSchema,
    password: newPasswordSchema,
    turnstileToken: turnstileTokenSchema
  },
  INVALID_BODY
)

// --- Sign-in ---

const loginFields = {
  email: emailSchema,
  password: existingPasswordSchema,
  remember: z.boolean().optional()
}

export const loginFormSchema = z.object(loginFields)

export const loginPayloadSchema = z.object(
  { ...loginFields, turnstileToken: turnstileTokenSchema },
  INVALID_BODY
)

// --- Password reset and email confirmation ---

/** The secret in an emailed link (64 characters). */
const linkTokenSchema = z
  .string('Link invalid sau expirat.')
  .min(1, 'Link invalid sau expirat.')
  .max(200, 'Link invalid sau expirat.')

export const forgotPasswordFormSchema = z.object({ email: emailSchema })

export const forgotPasswordPayloadSchema = z.object(
  { turnstileToken: turnstileTokenSchema, email: emailSchema },
  INVALID_BODY
)

export const resetPasswordFormSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string('Confirmarea parolei este obligatorie')
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Parolele nu coincid',
    path: ['confirmPassword']
  })

export const resetPasswordPayloadSchema = z.object(
  { token: linkTokenSchema, password: newPasswordSchema },
  INVALID_BODY
)

export const verifyEmailPayloadSchema = z.object({ token: linkTokenSchema }, INVALID_BODY)

// --- Account page ---

/** The profile, with the phone already without spaces. An empty phone removes it. */
export const profileSchema = z.object(
  { ...accountNames, phone: phoneSchema.or(z.literal('')) },
  INVALID_BODY
)

export const changePasswordPayloadSchema = z.object(
  { currentPassword: existingPasswordSchema, newPassword: newPasswordSchema },
  INVALID_BODY
)
