/**
 * Type-guards used widely enough that hand-rolling them per call site
 * is noise. Keep this file tiny — it's a catalog, not a kitchen sink.
 */

export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

export function isFamilyReader(personaKind: string | undefined | null): boolean {
  return personaKind === "family" || personaKind === "student";
}
