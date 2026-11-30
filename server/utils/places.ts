import { and, eq } from 'drizzle-orm'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'

export interface Place {
  county: string
  city: string
}

/**
 * Whether an address can be saved with this county and city: the city must be
 * one of the county's in the location tables, which fill the form's lists.
 *
 * A saved address that keeps both is always accepted. When a locality is
 * renamed later, its customers can still change the rest of their address, such
 * as the phone number, without choosing it again.
 */
export async function isAcceptedPlace(
  db: LibSQLDatabase<typeof schema>,
  place: Place,
  saved?: Place
): Promise<boolean> {
  if (saved && saved.county === place.county && saved.city === place.city) return true

  const [match] = await db
    .select({ id: schema.cities.id })
    .from(schema.cities)
    .innerJoin(schema.counties, eq(schema.counties.id, schema.cities.countyId))
    .where(and(eq(schema.counties.name, place.county), eq(schema.cities.name, place.city)))
    .limit(1)
  return match !== undefined
}

/** Refuse with a 400 a place `isAcceptedPlace` doesn't accept. */
export async function requireAcceptedPlace(
  db: LibSQLDatabase<typeof schema>,
  place: Place,
  saved?: Place
): Promise<void> {
  if (!(await isAcceptedPlace(db, place, saved))) {
    throw createError({
      statusCode: 400,
      message: 'Localitatea aleasa nu apartine judetului. Alege din nou judetul si localitatea.'
    })
  }
}
