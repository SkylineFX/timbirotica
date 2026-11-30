import { describe, it, expect } from 'vitest'
import type { z } from 'zod'
import {
  changePasswordPayloadSchema,
  existingPasswordSchema,
  forgotPasswordPayloadSchema,
  loginPayloadSchema,
  newPasswordSchema,
  profileSchema,
  registerFormSchema,
  registerPayloadSchema,
  resetPasswordFormSchema,
  resetPasswordPayloadSchema
} from '~~/shared/schemas/auth'
import { contactFormSchema, contactPayloadSchema } from '~~/shared/schemas/contact'

/** The first message, which is what the endpoints send back. */
const firstError = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).error?.issues[0]?.message

const account = {
  firstName: 'Ana',
  lastName: 'Pop',
  phone: '0721234567',
  email: 'ana.pop@exemplu.ro',
  password: 'Parola123',
  turnstileToken: 'token'
}

describe('newPasswordSchema', () => {
  it('accepts 8 to 128 characters with a capital letter and a digit', () => {
    expect(newPasswordSchema.safeParse('Parola12').success).toBe(true)
    expect(newPasswordSchema.safeParse('P1' + 'a'.repeat(126)).success).toBe(true)
  })

  it('names the rule that is broken', () => {
    expect(firstError(newPasswordSchema, 'Par1')).toBe(
      'Parola trebuie sa aiba cel putin 8 caractere'
    )
    expect(firstError(newPasswordSchema, 'parola12')).toBe(
      'Parola trebuie sa contina cel putin o litera mare'
    )
    expect(firstError(newPasswordSchema, 'Parolaaa')).toBe(
      'Parola trebuie sa contina cel putin o cifra'
    )
    expect(firstError(newPasswordSchema, 'P1' + 'a'.repeat(127))).toBe(
      'Parola poate avea cel mult 128 de caractere'
    )
    expect(firstError(newPasswordSchema, undefined)).toBe('Parola este obligatorie')
  })
})

describe('existingPasswordSchema', () => {
  it('accepts a password chosen before the current rules, however it looks', () => {
    for (const password of ['x', 'parola', 'P1' + 'a'.repeat(500)]) {
      expect(existingPasswordSchema.safeParse(password).success).toBe(true)
      expect(loginPayloadSchema.safeParse({ ...account, password }).success).toBe(true)
    }
    const body = { currentPassword: 'x', newPassword: 'Parola123' }
    expect(changePasswordPayloadSchema.safeParse(body).success).toBe(true)
  })

  it('refuses an empty or oversized one', () => {
    expect(firstError(existingPasswordSchema, '')).toBe('Parola este obligatorie')
    expect(existingPasswordSchema.safeParse('a'.repeat(1001)).success).toBe(false)
  })
})

describe('registration', () => {
  it('removes the spaces around names, and refuses a name made only of spaces', () => {
    const result = registerPayloadSchema.parse({ ...account, firstName: '  Ana ' })
    expect(result.firstName).toBe('Ana')
    expect(firstError(registerPayloadSchema, { ...account, firstName: '    ' })).toBe(
      'Prenumele trebuie sa aiba cel putin 2 caractere'
    )
  })

  it('limits the length of names and the email', () => {
    expect(firstError(registerPayloadSchema, { ...account, lastName: 'a'.repeat(101) })).toBe(
      'Numele poate avea cel mult 100 de caractere'
    )
    const email = `${'a'.repeat(60)}@${'b'.repeat(60)}.${'c'.repeat(60)}.${'d'.repeat(60)}.${'e'.repeat(60)}.ro`
    expect(firstError(registerPayloadSchema, { ...account, email })).toBe(
      'Adresa de email nu este valida'
    )
  })

  it('accepts spaces in the phone in the form, but not in the request', () => {
    const form = { ...account, phone: '0721 234 567', passwordConfirm: account.password }
    expect(registerFormSchema.safeParse(form).success).toBe(true)
    expect(firstError(registerPayloadSchema, { ...account, phone: '0721 234 567' })).toBe(
      'Numar de telefon invalid'
    )
  })

  it('shows a different confirmation under its own field', () => {
    const form = { ...account, passwordConfirm: 'Altceva123' }
    const issue = registerFormSchema.safeParse(form).error?.issues[0]
    expect(issue).toMatchObject({ message: 'Parolele nu sunt identice', path: ['passwordConfirm'] })
  })
})

describe('password reset', () => {
  it('asks for a Turnstile answer before anything else', () => {
    expect(firstError(forgotPasswordPayloadSchema, {})).toBe(
      'Verificare lipsa. Reincarca pagina si incearca din nou.'
    )
  })

  it('refuses a missing, empty or oversized link, and a weak password', () => {
    const body = { token: 'a'.repeat(64), password: 'Parola123' }
    expect(resetPasswordPayloadSchema.safeParse(body).success).toBe(true)
    for (const token of [undefined, '', 5, 'a'.repeat(201)]) {
      expect(firstError(resetPasswordPayloadSchema, { ...body, token })).toBe(
        'Link invalid sau expirat.'
      )
    }
    expect(firstError(resetPasswordPayloadSchema, { ...body, password: 'parola123' })).toBe(
      'Parola trebuie sa contina cel putin o litera mare'
    )
  })

  it('compares the two passwords in the form', () => {
    const form = { password: 'Parola123', confirmPassword: 'Parola124' }
    expect(firstError(resetPasswordFormSchema, form)).toBe('Parolele nu coincid')
  })
})

describe('profileSchema', () => {
  const profile = { firstName: 'Ana', lastName: 'Pop', phone: '' }

  it('accepts an empty phone, and names an invalid one', () => {
    expect(profileSchema.safeParse(profile).success).toBe(true)
    expect(firstError(profileSchema, { ...profile, phone: '123' })).toBe('Numar de telefon invalid')
  })

  it('refuses a name made only of spaces', () => {
    expect(firstError(profileSchema, { ...profile, lastName: '   ' })).toBe(
      'Numele trebuie sa aiba cel putin 2 caractere'
    )
  })
})

describe('contact form', () => {
  const message = {
    name: 'Ana Pop',
    email: 'ana.pop@exemplu.ro',
    subject: 'Intrebare',
    message: 'Buna ziua, am o intrebare.'
  }

  it('has the same limits on the page and on the server', () => {
    const tooLong = { ...message, message: 'a'.repeat(5001) }
    const expected = 'Mesajul poate avea cel mult 5000 de caractere'
    expect(firstError(contactFormSchema, tooLong)).toBe(expected)
    expect(firstError(contactPayloadSchema, { ...tooLong, turnstileToken: 'x' })).toBe(expected)
  })
})

describe('a request without a valid body', () => {
  it('gets a Romanian message', () => {
    for (const body of [undefined, null, 'text', 5]) {
      expect(firstError(registerPayloadSchema, body)).toBe('Date invalide.')
      expect(firstError(loginPayloadSchema, body)).toBe('Date invalide.')
      expect(firstError(profileSchema, body)).toBe('Date invalide.')
      expect(firstError(contactPayloadSchema, body)).toBe('Datele formularului sunt invalide.')
    }
  })
})
