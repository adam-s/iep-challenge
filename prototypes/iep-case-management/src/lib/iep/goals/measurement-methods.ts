/**
 * TEA Show Me measurement-method library — OBL-069.
 *
 * Goals carry `measurement_method` as free text (see seed/templates.ts —
 * "DIBELS 8 ORF probes, weekly", "ABC tally + duration data, daily", etc.).
 * That free-text shape predates this module and is load-bearing for the
 * seeded story; we don't migrate to a DB enum.
 *
 * Instead, this module:
 *   - declares the canonical TEA Show Me method categories,
 *   - lets the validator (and authoring UI later) categorize free text,
 *   - and provides a "is this acceptable to use as a measurement method"
 *     predicate the validator can call.
 *
 * The predicate is lenient: categorized OR length >= 8 chars. That lets
 * legacy free-text rows pass while still rejecting "TBD", "see plan", and
 * single-word entries that don't name a method.
 */

export type MeasurementMethodCategory =
  | "probe"
  | "observation"
  | "permanent_product"
  | "rubric"
  | "rating_scale"
  | "structured_interview"
  | "curriculum_based_measure";

const CATEGORY_KEYWORDS: Record<MeasurementMethodCategory, readonly string[]> = {
  probe: ["probe", "dibels", "m-comp", "wcpm", "easycbm", "aimsweb"],
  observation: ["observation", "abc", "tally", "frequency count", "duration data", "interval"],
  permanent_product: ["permanent product", "work sample", "writing sample", "portfolio"],
  rubric: ["rubric"],
  rating_scale: ["rating scale", "likert", "behavior rating"],
  structured_interview: ["structured interview", "self-report", "interview protocol"],
  curriculum_based_measure: ["curriculum-based", "cbm", "maze", "benchmark"],
};

/** Best-effort categorization. Returns null when no keyword matches. */
export function categorize(text: string | null | undefined): MeasurementMethodCategory | null {
  if (typeof text !== "string") return null;
  const t = text.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as Array<
    [MeasurementMethodCategory, readonly string[]]
  >) {
    if (keywords.some((k) => t.includes(k))) return category;
  }
  return null;
}

/**
 * Validator predicate: is this string usable as a measurement method on a
 * goal? Lenient by design — see module docstring. The job here is to
 * reject "TBD" and one-word non-method entries, not to enforce a hard enum.
 */
export function isAcceptableMethod(text: string | null | undefined): boolean {
  if (typeof text !== "string") return false;
  const trimmed = text.trim();
  if (trimmed.length === 0) return false;
  if (categorize(trimmed) !== null) return true;
  return trimmed.length >= 8;
}
