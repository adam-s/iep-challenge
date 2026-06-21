/**
 * Goal-structure validator — OBL-011, OBL-033, OBL-068, OBL-069.
 *
 * Mirrors the shape of validatePwn in src/lib/pwn/index.ts: pure function
 * over a row shape, no DB writes, deterministic. Every downstream feature
 * that depends on goals being structurally complete (progress reports,
 * the freshness queue, the SPED flag-for-revision verb, the Endrew F.
 * appropriateness check) builds on these checks.
 *
 * Two checks compose:
 *   1) validateGoal(row)  — the seven OBL-011 components are present
 *   2) validateServiceGoalLinkage(servicePlans, goals)  — OBL-033, every
 *      service line names at least one goal domain it supports, and that
 *      domain is present in the version's goal set.
 *
 * validateIepGoals(...) runs both and returns the rolled-up shape the
 * page uses to drive the ChecksPanel.
 */

import { isAcceptableMethod } from "./measurement-methods";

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

/** Loose row shape — accept any goal-like object so callers don't have to
 * cast Drizzle row types. */
export interface GoalRow {
  id: string;
  domain: string;
  timeframe: string | null;
  conditions: string | null;
  behavior: string | null;
  criterion: string | null;
  baseline: string | null;
  target: string | null;
  measurementMethod: string | null;
}

export interface ServicePlanRow {
  id: string;
  serviceType: string;
  goalDomainCovered: string[];
}

export type GoalValidationResult =
  | { ok: true }
  | { ok: false; missing: GoalField[] };

export type LinkageResult =
  | { ok: true }
  | { ok: false; unlinkedServicePlanIds: string[] };

export interface IepGoalsValidationResult {
  ok: boolean;
  perGoal: Array<{ goalId: string; result: GoalValidationResult }>;
  linkage: LinkageResult;
}

export function validateGoal(g: GoalRow): GoalValidationResult {
  const missing: GoalField[] = [];
  if (!nonEmpty(g.timeframe)) missing.push("timeframe");
  if (!nonEmpty(g.conditions)) missing.push("conditions");
  if (!nonEmpty(g.behavior)) missing.push("behavior");
  if (!nonEmpty(g.criterion)) missing.push("criterion");
  if (!nonEmpty(g.baseline)) missing.push("baseline");
  if (!nonEmpty(g.target)) missing.push("target");
  if (!isAcceptableMethod(g.measurementMethod)) missing.push("measurementMethod");
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

/**
 * OBL-033: every service line must declare at least one goal domain it
 * supports, AND that declared domain must actually appear in the
 * version's goal set. A service line that covers `social_communication`
 * when no goal in the version targets that domain is unlinked from FAPE.
 */
export function validateServiceGoalLinkage(
  servicePlans: ServicePlanRow[],
  goals: GoalRow[],
): LinkageResult {
  const goalDomains = new Set(goals.map((g) => g.domain));
  const unlinked: string[] = [];
  for (const sp of servicePlans) {
    const covered = sp.goalDomainCovered ?? [];
    if (covered.length === 0) {
      unlinked.push(sp.id);
      continue;
    }
    const hasMatch = covered.some((d) => goalDomains.has(d));
    if (!hasMatch) unlinked.push(sp.id);
  }
  return unlinked.length === 0 ? { ok: true } : { ok: false, unlinkedServicePlanIds: unlinked };
}

/** Roll up per-goal validation + service linkage into a single result. */
export function validateIepGoals(input: {
  goals: GoalRow[];
  servicePlans: ServicePlanRow[];
}): IepGoalsValidationResult {
  const perGoal = input.goals.map((g) => ({ goalId: g.id, result: validateGoal(g) }));
  const linkage = validateServiceGoalLinkage(input.servicePlans, input.goals);
  const allGoalsOk = perGoal.every((p) => p.result.ok);
  return { ok: allGoalsOk && linkage.ok, perGoal, linkage };
}

function nonEmpty(s: string | null | undefined): boolean {
  return typeof s === "string" && s.trim().length > 0;
}
