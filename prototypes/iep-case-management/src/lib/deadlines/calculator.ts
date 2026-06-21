/**
 * Per-obligation deadline calculator (ADR-0002).
 *
 * Pure: given an obligation, an anchor date, and a calendar + student context,
 * return a `DeadlineComputation`. Caller decides UI presentation and audit.
 */

import type { DistrictCalendarRegistry } from "./calendar";
import {
  type DeadlineComputation,
  type ObligationTimeline,
  type StudentTimelineContext,
  getTimeline,
} from "./timelines";

export function nextDeadline(
  oblIdOrTimeline: string | ObligationTimeline,
  anchor: Date,
  ctx: {
    calendar: DistrictCalendarRegistry;
    student?: StudentTimelineContext;
    asOf?: Date;
  },
): DeadlineComputation {
  const obl =
    typeof oblIdOrTimeline === "string"
      ? getTimeline(oblIdOrTimeline)
      : oblIdOrTimeline;
  if (!obl) {
    throw new Error(
      `nextDeadline: unknown obligation ${typeof oblIdOrTimeline === "string" ? oblIdOrTimeline : "<unspecified>"}`,
    );
  }
  const { deadline, notes } = obl.resolve(anchor, ctx.calendar, ctx.student);
  const asOf = ctx.asOf ?? new Date();
  const daysUntil = Math.ceil((deadline.getTime() - asOf.getTime()) / 86_400_000);
  return {
    oblId: obl.oblId,
    citation: obl.citation,
    trigger: obl.trigger,
    unitUsed: obl.unit,
    window: obl.window,
    anchor,
    deadline,
    daysUntil,
    alertLevel: classifyAlert(daysUntil, obl.alertWindows),
    notes,
  };
}

/**
 * Pick the worst (lowest daysUntil) deadline across a set of obligations
 * anchored to the same student. Useful for the case-manager dashboard
 * "next deadline" countdown.
 */
export function worstDeadline(
  deadlines: DeadlineComputation[],
): DeadlineComputation | null {
  if (deadlines.length === 0) return null;
  return [...deadlines].sort((a, b) => a.daysUntil - b.daysUntil)[0];
}

function classifyAlert(
  daysUntil: number,
  alertWindows: number[],
): DeadlineComputation["alertLevel"] {
  if (daysUntil < 0) return "overdue";
  // Smallest non-zero window = "imminent" threshold; max window = outer
  // "approaching" boundary; everything else above is "safe".
  const sorted = [...alertWindows].sort((a, b) => a - b);
  const nonZero = sorted.filter((w) => w > 0);
  const imminentThreshold = nonZero[0] ?? 0;
  const approachingThreshold = sorted[sorted.length - 1] ?? 0;
  if (daysUntil <= imminentThreshold) return "imminent";
  if (daysUntil <= approachingThreshold) return "approaching";
  return "safe";
}
