// The shop writes Romanian without diacritics (AGENTS.md). Text that comes
// from elsewhere with them, such as Nuxt UI's Romanian labels, goes through
// these first.

/** The text without its diacritics: "Închide" becomes "Inchide". */
export function stripDiacritics(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** A copy of nested texts (objects of strings) without diacritics. */
export function stripDiacriticsDeep<T>(value: T): T {
  if (typeof value === 'string') return stripDiacritics(value) as T
  if (Array.isArray(value)) return value.map(stripDiacriticsDeep) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [key, stripDiacriticsDeep(inner)])
    ) as T
  }
  return value
}
