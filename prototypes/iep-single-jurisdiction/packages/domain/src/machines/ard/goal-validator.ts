/**
 * Goal-completeness validator — OBL-011 / 34 CFR §300.320(a)(2).
 *
 * Pure function over a goal-row shape. The seven required fields are
 * split across two persistence layers:
 *
 *   First-class columns       : baseline, target, measurementMethod
 *   metadata.fields.<key>     : timeframe, conditions, behavior, criterion
 *
 * Lifted from prototypes/iep-case-management/src/lib/iep/goals/validate.ts
 * with two adjustments for the monorepo's schema:
 *   - The four narrative fields are sourced from metadata.fields (the
 *     prototype kept them as columns; we kept iep-ard-lifecycle's
 *     leaner shape and pushed the narrative fields into JSONB).
 *   - The OBL-069 measurement-method-quality heuristic (isAcceptableMethod
 *     from the case-management prototype) is NOT applied here. v1
 *     checks presence only; the quality heuristic lifts when OBL-069
 *     gets its own iteration.
 *   - OBL-033 service-goal-linkage validation is dropped. Service plans
 *     in the lifted schema don't carry goalDomainCovered; revisit when
 *     a real service-plan UI ships.
 *
 * Empty `goals[]` is itself a finalization failure: an IEP without
 * measurable annual goals can never be made FAPE-compliant.
 */

export type GoalField =
  | "timeframe"
  | "conditions"
  | "behavior"
  | "criterion"
  | "baseline"
  | "target"
  | "measurementMethod";

export const GOAL_FIELDS: readonly GoalField[] = [
  "timeframe",
  "conditions",
  "behavior",
  "criterion",
  "baseline",
  "target",
  "measurementMethod",
];

// Row shape — accept any goal-like object so callers don't have to
// import a Drizzle row type into @iep/domain. The shape mirrors
// packages/data's `goals` table but stays an interface here.
export interface GoalRow {
  id: string;
  domain: string;
  baseline: string | null;
  target: string | null;
  measurementMethod: string | null;
  metadata: { fields?: Partial<Record<GoalField, string>> } | Record<string, unknown>;
}

export type GoalValidationResult =
  | { ok: true }
  | { ok: false; missing: GoalField[] };

export interface GoalIssue {
  goalId: string;
  missing: GoalField[];
}

export type GoalsValidationResult =
  | { ok: true }
  | { ok: false; reason: string; perGoal: GoalIssue[] };

const NARRATIVE_MIN_LENGTH = 3;

export function validateGoal(g: GoalRow): GoalValidationResult {
  const missing: GoalField[] = [];
  const fields = (g.metadata as { fields?: Partial<Record<GoalField, string>> })
    ?.fields ?? {};

  if (!nonEmptyNarrative(fields.timeframe) || isVague(fields.timeframe))
    missing.push("timeframe");
  if (!nonEmptyNarrative(fields.conditions) || isVague(fields.conditions))
    missing.push("conditions");
  if (!nonEmptyNarrative(fields.behavior) || isVague(fields.behavior))
    missing.push("behavior");
  if (!nonEmptyNarrative(fields.criterion) || isVague(fields.criterion))
    missing.push("criterion");
  if (!nonEmpty(g.baseline)) missing.push("baseline");
  if (!nonEmpty(g.target)) missing.push("target");
  if (!nonEmpty(g.measurementMethod)) missing.push("measurementMethod");

  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

export function validateGoalsForFinalization(
  goals: GoalRow[],
): GoalsValidationResult {
  if (goals.length === 0) {
    return {
      ok: false,
      reason: "OBL-011: no measurable annual goals on this IEP",
      perGoal: [],
    };
  }
  const perGoal: GoalIssue[] = [];
  for (const g of goals) {
    const r = validateGoal(g);
    if (!r.ok) perGoal.push({ goalId: g.id, missing: r.missing });
  }
  if (perGoal.length === 0) return { ok: true };
  return {
    ok: false,
    reason: `OBL-011: ${perGoal.length} goal${perGoal.length === 1 ? "" : "s"} missing required fields`,
    perGoal,
  };
}

function nonEmpty(s: string | null | undefined): boolean {
  return typeof s === "string" && s.trim().length > 0;
}

// Narrative fields demand more than a one-character entry. "T" or "x"
// trips this; "TBD" doesn't, but it's a known-good follow-up (lift the
// OBL-069 quality heuristic in its own iteration).
function nonEmptyNarrative(s: string | undefined): boolean {
  return typeof s === "string" && s.trim().length >= NARRATIVE_MIN_LENGTH;
}

// OBL-011 / Endrew F. defense — narrative fields that are *present*
// but pure filler ("improve", "work on", "develop skills") fail the
// measurability bar. The matcher is intentionally narrow: only flags
// goals whose entire trimmed content is one of the named vague
// phrases (with no qualifying clause). A goal that says "improve
// reading comprehension to 80% accuracy across 5 grade-level passages"
// is fine — the phrase isn't the whole story.
const VAGUE_NARRATIVES = new Set([
  "improve",
  "work on",
  "develop skills",
  "make progress",
  "do better",
  "as appropriate",
  "as needed",
]);

function isVague(s: string | undefined): boolean {
  if (typeof s !== "string") return false;
  const normalized = s.trim().toLowerCase().replace(/[.,!?]+$/g, "");
  return VAGUE_NARRATIVES.has(normalized);
}
