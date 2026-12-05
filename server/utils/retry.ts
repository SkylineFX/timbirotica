/** The waits before an email's second and third try (see withRetries). */
export const EMAIL_RETRY_DELAYS_MS: readonly number[] = [1000, 4000]

/**
 * Runs `attempt`, and runs it again after each delay while it throws: with the
 * default delays, up to 3 tries within about 5 seconds, which fits in a
 * Worker's `waitUntil`. Gives what the first successful try gives, or throws
 * the last try's error.
 */
export async function withRetries<T>(
  attempt: () => Promise<T>,
  delaysMs: readonly number[] = EMAIL_RETRY_DELAYS_MS
): Promise<T> {
  for (const [index, delay] of delaysMs.entries()) {
    try {
      return await attempt()
    } catch (err) {
      console.warn(`Try ${index + 1} failed, trying again in ${delay} ms:`, err)
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
  return attempt()
}
