import { z } from 'zod'
import { phoneFormSchema, phoneSchema, TEXT_MAX, tooLong } from './text'

const NAME_REGEX = /^[\p{L}\s'-]{2,}$/u
const POSTAL_REGEX = /^\d{6}$/

// Form-side schema (what AddressForm collects)
export const addressFormSchema = z.object({
  firstName: z
    .string()
    .regex(NAME_REGEX, 'Prenume prea scurt')
    .max(TEXT_MAX.name, tooLong('Prenumele', TEXT_MAX.name)),
  lastName: z
    .string()
    .regex(NAME_REGEX, 'Nume prea scurt')
    .max(TEXT_MAX.name, tooLong('Numele', TEXT_MAX.name)),
  phone: phoneFormSchema,
  county: z
    .string({ error: 'Selecteaza judetul' })
    .min(2, 'Selecteaza judetul')
    .max(TEXT_MAX.place, 'Selecteaza judetul'),
  city: z
    .string({ error: 'Selecteaza localitatea' })
    .min(2, 'Selecteaza localitatea')
    .max(TEXT_MAX.place, 'Selecteaza localitatea'),
  street: z
    .string()
    .min(5, 'Adresa trebuie sa aiba minim 5 caractere')
    .max(TEXT_MAX.street, tooLong('Adresa', TEXT_MAX.street)),
  postalCode: z.string().regex(POSTAL_REGEX, 'Cod postal invalid').optional().or(z.literal('')),
  isDefaultShipping: z.boolean().optional()
})

// Payload-side schema (what the API receives)
export const addressPayloadSchema = addressFormSchema.extend({
  phone: phoneSchema
})

export type AddressForm = z.infer<typeof addressFormSchema>
export type AddressPayload = z.infer<typeof addressPayloadSchema>
