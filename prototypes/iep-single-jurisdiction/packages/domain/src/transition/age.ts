// Age helpers used by transition-planning, surrogate-needs, and any
// surface that gates on a student's age relative to a reference date.
// The student record stores DOB as YYYY-MM-DD (date column); these
// helpers normalize that to UTC midnight on read.

export function ageOnDate(
  dob: string | Date | null | undefined,
  asOf: Date,
): number | null {
  if (!dob) return null;
  const birth = typeof dob === "string" ? new Date(`${dob}T00:00:00Z`) : dob;
  if (Number.isNaN(birth.getTime())) return null;
  let age = asOf.getUTCFullYear() - birth.getUTCFullYear();
  const monthDelta = asOf.getUTCMonth() - birth.getUTCMonth();
  if (
    monthDelta < 0 ||
    (monthDelta === 0 && asOf.getUTCDate() < birth.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

export function hasReachedAge(
  dob: string | Date | null | undefined,
  asOf: Date,
  age: number,
): boolean {
  const current = ageOnDate(dob, asOf);
  return current != null && current >= age;
}
