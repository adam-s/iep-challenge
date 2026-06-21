/**
 * Finalization gate — the single boundary the server action consults
 * before firing `compile_deliberations`.
 *
 * recordingGate (in machine.ts) covers the participants + special-factors
 * checks from OBL-037 / OBL-049 / OBL-045. validateGoalsForFinalization
 * covers OBL-011. Both must pass for the IEP to advance to finalized.
 *
 * The machine itself stays pure of goal data — goals live in their own
 * Postgres table, and the calling server action joins them before
 * calling this helper. Keeping the machine context free of goals avoids
 * having to serialize a goals[] into the XState snapshot JSONB; the
 * trade-off is that finalization correctness depends on the caller
 * loading goals + calling this helper before sending the event.
 *
 * defense-in-depth: this helper is the one place that combines both
 * checks. The case-manager UI renders the result at page-load time so
 * the operator sees what's missing BEFORE clicking "Finalize"; the
 * server action re-runs the same check after the click to prevent
 * stale-cache attacks.
 */

import { recordingGate } from "./machine";
import { currentContext } from "./transition";
import type { ArdSnapshot } from "./transition";
import {
  type GoalIssue,
  type GoalRow,
  validateGoalsForFinalization,
} from "./goal-validator";

export type FinalizationCheck =
  | { ok: true }
  | {
      ok: false;
      reasons: string[];
      // Detailed per-goal issues when OBL-011 trips, so the UI can
      // render a per-row breakdown rather than a flat reason list.
      perGoal: GoalIssue[];
    };

export function validateForFinalization(
  snapshot: ArdSnapshot,
  goals: GoalRow[],
): FinalizationCheck {
  const reasons: string[] = [];
  let perGoal: GoalIssue[] = [];

  // 1) Participants + special factors (the existing recordingGate).
  const ctx = currentContext(snapshot);
  const recording = recordingGate(ctx);
  if (!recording.ok) reasons.push(recording.reason);

  // 2) OBL-011 goal completeness.
  const goalCheck = validateGoalsForFinalization(goals);
  if (!goalCheck.ok) {
    reasons.push(goalCheck.reason);
    perGoal = goalCheck.perGoal;
  }

  if (reasons.length === 0) return { ok: true };
  return { ok: false, reasons, perGoal };
}
