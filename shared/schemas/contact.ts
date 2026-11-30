import { z } from 'zod'
import { emailSchema, TEXT_MAX, tooLong, turnstileTokenSchema } from './text'

const SUBJECT_MAX = 200
const MESSAGE_MAX = 5000

const contactFields = {
  name: z
    .string('Numele este obligatoriu')
    .min(2, 'Numele trebuie sa aiba cel putin 2 caractere')
    .max(TEXT_MAX.name, tooLong('Numele', TEXT_MAX.name)),
  email: emailSchema,
  subject: z
    .string('Subiectul este obligatoriu')
    .min(5, 'Subiectul trebuie sa aiba cel putin 5 caractere')
    .max(SUBJECT_MAX, tooLong('Subiectul', SUBJECT_MAX)),
  message: z
    .string('Mesajul este obligatoriu')
    .min(10, 'Mesajul trebuie sa aiba cel putin 10 caractere')
    .max(MESSAGE_MAX, tooLong('Mesajul', MESSAGE_MAX))
}

/** The contact form, on the page. */
export const contactFormSchema = z.object(contactFields)

/** The contact form as sent to the server. */
export const contactPayloadSchema = z.object(
  { ...contactFields, turnstileToken: turnstileTokenSchema },
  { error: 'Datele formularului sunt invalide.' }
)
