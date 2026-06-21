import type { ResultValues, TemplateItem } from "@iep/widgets";
import type { CriterionType, Goal } from "@/lib/db/queries";

/**
 * Turn a captured result's polymorphic `values` JSON into a single
 * numeric score in the unit of the goal's criterion. Used by the
 * progress chart, distribution panel, and any aggregation. Returns
 * null when the result has no widget instance that can supply the
 * relevant unit (rare — typically a misconfigured template).
 */
export function scoreResult(
  values: Record<string, unknown>,
  items: TemplateItem[],
  criterionType: CriterionType,
): number | null {
  // Walk items in order; the first match wins. A template should not
  // contain more than one widget contributing to the goal's unit — if
  // it does, we take the first by document order, which matches what a
  // teacher sees on the form.
  for (const item of items) {
    const v = values[item.instanceId];
    if (v === undefined || v === null) continue;
    const s = scoreOne(item.kind, v, criterionType);
    if (s !== null) return s;
  }
  return null;
}

type Scorer = (
  v: Record<string, unknown>,
  criterionType: CriterionType,
) => number | null;

/**
 * Widget kinds that intentionally never contribute a score —
 * categorical / metadata captures. The coverage test asserts every
 * registry kind is either here or in SCORERS, so a new widget kind
 * cannot silently fall through to "no score" (and thus vanish from
 * charts and PDF exports).
 */
export const NON_SCORING_KINDS: ReadonlySet<string> = new Set([
  "choice",
  "checklist",
  "date",
  "zone-picker",
  "prompt-level",
  "text-note",
]);

export const SCORERS: Record<string, Scorer> = {
  "trial-by-trial": (v, criterionType) => {
    const trials = (v.trials ?? []) as Array<{ response: string }>;
    if (trials.length === 0) return null;
    const correct = trials.filter((t) => t.response === "+").length;
    if (criterionType === "percent") return correct / trials.length;
    if (criterionType === "count") return correct;
    return correct / trials.length;
  },
  frequency: (v, criterionType) => {
    const count = (v.count ?? 0) as number;
    const minutes = (v.observationMinutes ?? 0) as number;
    if (criterionType === "rate") {
      return minutes > 0 ? count / minutes : null;
    }
    if (criterionType === "count") return count;
    return count;
  },
  duration: (v, criterionType) => {
    const episodes = (v.episodes ?? []) as Array<{
      startedAt: string;
      endedAt: string;
    }>;
    const totalSec = episodes.reduce((sum, e) => {
      const a = Date.parse(e.startedAt);
      const b = Date.parse(e.endedAt);
      if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return sum;
      return sum + (b - a) / 1000;
    }, 0);
    if (criterionType === "minutes") return totalSec / 60;
    if (criterionType === "count") return episodes.length;
    return totalSec / 60;
  },
  interval: (v, criterionType) => {
    const cells = (v.cells ?? []) as boolean[];
    if (cells.length === 0) return null;
    const observed = cells.filter(Boolean).length;
    if (criterionType === "percent") return observed / cells.length;
    if (criterionType === "count") return observed;
    return observed / cells.length;
  },
  "task-analysis": (v, criterionType) => {
    const supports = (v.supports ?? []) as string[];
    if (supports.length === 0) return null;
    const indep = supports.filter((s) => s === "independent").length;
    if (criterionType === "steps_independent") return indep;
    if (criterionType === "percent") return indep / supports.length;
    return indep;
  },
  abc: (v) => {
    const incidents = (v.incidents ?? []) as unknown[];
    // ABC goals are reduction-style — score is incident count per
    // session. Caller's criterion is typically "no more than N per day".
    return incidents.length;
  },
  rating: (v) => {
    // Rating returns its raw ordinal score. For percent criteria,
    // the goal config's criterionTarget is also on the same scale,
    // so a goal "Rating(0–10) target 7" plots and compares directly.
    const score = v.score;
    return typeof score === "number" ? score : null;
  },
  number: (v) => {
    const num = v.value;
    return typeof num === "number" ? num : null;
  },
  thermometer: (v) => {
    const n = v.value;
    return typeof n === "number" ? n : null;
  },
  rubric: (v) => {
    const s = v.score;
    return typeof s === "number" ? s : null;
  },
  latency: (v) => {
    const sec = v.seconds;
    return typeof sec === "number" ? sec : null;
  },
  "mastery-row": (v) => {
    // Score = number of items at maxScore (i.e., mastered). The
    // caller's criterion type "count" pairs naturally with this.
    const scores = (v.scores ?? []) as number[];
    if (scores.length === 0) return null;
    const max = Math.max(...scores);
    return scores.filter((s) => s === max).length;
  },
  counter: (v) => {
    return (v.count ?? 0) as number;
  },
  stopwatch: (v, criterionType) => {
    const sec = (v.seconds ?? 0) as number;
    if (criterionType === "minutes") return sec / 60;
    return sec;
  },
};

function scoreOne(
  kind: string,
  value: unknown,
  criterionType: CriterionType,
): number | null {
  const scorer = SCORERS[kind];
  if (!scorer) return null;
  return scorer(value as Record<string, unknown>, criterionType);
}

/**
 * Build the typed `(timestamp, score)` series for a goal. Drops
 * unscoreable rows; sorts ascending by capturedAt. Single source of
 * truth — used by student-detail goal cards, goal-detail trajectory,
 * and the print route's trajectory cell.
 */
export type ProgressPoint = { capturedAt: number; score: number };

export function getGoalProgressPoints(
  goal: Pick<Goal, "criterionType">,
  results: ReadonlyArray<{ capturedAt: number; values: ResultValues }>,
  templateItems: TemplateItem[],
): ProgressPoint[] {
  return results
    .map((r) => ({
      capturedAt: r.capturedAt,
      score: scoreResult(r.values, templateItems, goal.criterionType),
    }))
    .filter((p): p is ProgressPoint => p.score !== null)
    .sort((a, b) => a.capturedAt - b.capturedAt);
}

/**
 * Format a numeric score back to a human-readable label keyed to the
 * goal's criterion unit. Used by axis tick formatters + tooltips.
 */
export function formatScore(value: number, criterionType: CriterionType): string {
  switch (criterionType) {
    case "percent":
      return `${Math.round(value * 100)}%`;
    case "count":
      return value.toFixed(0);
    case "minutes":
      return `${value.toFixed(1)}m`;
    case "rate":
      return `${value.toFixed(2)}/min`;
    case "steps_independent":
      return value.toFixed(0);
    default:
      return value.toFixed(2);
  }
}
