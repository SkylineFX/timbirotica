import { z } from 'zod'

// The id a browser gives a request that must count once, such as an order or
// the guest cart it adds to an account. Sent again with the same id (its answer
// was lost, or the page reloaded), the request finds what the first one saved.

/** A client token: 32 lowercase hex characters (128 random bits). */
export const clientTokenSchema = z.string().regex(/^[0-9a-f]{32}$/)

/** A new random client token. Unlike crypto.randomUUID, it also works on a page served over http. */
export function newClientToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
