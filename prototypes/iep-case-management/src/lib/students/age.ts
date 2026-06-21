/**
 * Pure age math over a student's `dob` (nullable date) and a clock-overridable
 * `now`. Used to gate the transition trifecta on `/students/[id]`:
 *   • age ≥ 14 → Texas 10-issue consideration (TEC §29.011, OBL-013/030)
 *   • age ≥ 16 → federal 4-domain postsecondary goals (§300.320(b), OBL-031)
 *   • age ≥ 17 → transfer-of-rights notice (§300.520, OBL-018)
 *
 * Null dob is surfaced, never crashes — about 3% of real SIS imports lack
 * it and the UI shows a "DOB required" banner rather than miscount the
 * student into a trigger bucket.
 */

export function ageOnDate(
  dob: string | Date | null | undefined,
  now: Date,
): number | null {
  if (!dob) return null;
  const d =
    typeof dob === "string"
      ? new Date((dob.length === 10 ? dob + "T00:00:00Z" : dob))
      : dob;
  if (Number.isNaN(d.getTime())) return null;
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - d.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && now.getUTCDate() < d.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

export function hasReachedAge(
  dob: string | Date | null | undefined,
  now: Date,
  target: number,
): boolean {
  const a = ageOnDate(dob, now);
  return a != null && a >= target;
}

export type TransitionAgeBucket =
  | "under_14"
  | "14_15"
  | "16"
  | "17"
  | "18_plus"
  | "unknown";

export function transitionAgeBucket(
  dob: string | Date | null | undefined,
  now: Date,
): TransitionAgeBucket {
  const a = ageOnDate(dob, now);
  if (a == null) return "unknown";
  if (a < 14) return "under_14";
  if (a < 16) return "14_15";
  if (a < 17) return "16";
  if (a < 18) return "17";
  return "18_plus";
}
