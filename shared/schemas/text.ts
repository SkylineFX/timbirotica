import { z } from 'zod'

// The longest text each kind of field accepts, far above real values (the
// longest street saved so far has 128 characters). Without a limit, a request
// could save megabytes of text, which then go into emails and the proforma.
export const TEXT_MAX = {
  name: 100,
  email: 254,
  street: 200,
  place: 100,
  companyName: 200,
  bankName: 100,
  // Fields whose format has a fixed length once spaces are removed.
  code: 50,
  phone: 30
} as const

/** The message for a text that is too long, e.g. "Adresa poate avea cel mult 200 de caractere". */
export const tooLong = (field: string, max: number): string =>
  `${field} poate avea cel mult ${max} de caractere`

const PHONE_MESSAGE = 'Numar de telefon invalid'

/** A phone number as typed in a form: 0XXX XXX XXX, with or without the spaces. */
export const phoneFormSchema = z
  .string('Numarul de telefon este obligatoriu')
  .regex(/^0\d{3}\s?\d{3}\s?\d{3}$/, PHONE_MESSAGE)

/** A phone number as sent to the server and saved: 0XXXXXXXXX. */
export const phoneSchema = z
  .string('Numarul de telefon este obligatoriu')
  .regex(/^0\d{9}$/, PHONE_MESSAGE)

/** An email address. */
export const emailSchema = z
  .email('Adresa de email nu este valida')
  .max(TEXT_MAX.email, 'Adresa de email nu este valida')

/** The Turnstile answer sent with a form. Cloudflare's tokens have at most 2048 characters. */
export const turnstileTokenSchema = z
  .string('Verificare lipsa. Reincarca pagina si incearca din nou.')
  .min(1, 'Verificare lipsa. Reincarca pagina si incearca din nou.')
  .max(2048, 'Verificare esuata. Reincarca pagina si incearca din nou.')
