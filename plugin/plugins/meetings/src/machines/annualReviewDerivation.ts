/**
 * annualReviewDerivation — derived state for the annual-review
 * obligation (34 CFR §300.323(c) — "review … at least annually").
 *
 * Unlike the other G-series tranches, the annual review is not a
 * state machine. It's a DERIVED property of the student's most
 * recent finalized IEP meeting: count the days since that meeting
 * was finalized, and bucket the result into one of five phases.
 *
 * The function below is the single source of truth for that
 * derivation. Chart rows, dashboard widgets, and the lifecycle
 * stepper all read from this so they can't disagree.
 *
 * Buckets:
 *
 *   no_finalized    — student has never had a finalized IEP yet
 *                     (pre-initial-IEP territory; nothing to
 *                     annually review). Other tranches handle
 *                     this phase.
 *
 *   recently_done   — finalized within the last 180 days (~6 mo).
 *                     The annual review surface is quiet.
 *
 *   approaching     — finalized 180–305 days ago. Quiet but
 *                     surface a "schedule annual review soon"
 *                     row when the cm asks.
 *
 *   due             — finalized 305–365 days ago. Active row:
 *                     "Schedule annual review" with CTA. The
 *                     team has roughly two months of runway.
 *
 *   overdue         — finalized > 365 days ago. Danger row:
 *                     "Annual review is overdue by N days".
 *                     The federal requirement is breached.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const APPROACHING_THRESHOLD_DAYS = 180;
const DUE_THRESHOLD_DAYS = 305;
const OVERDUE_THRESHOLD_DAYS = 365;

export type AnnualReviewBucket =
  | "no_finalized"
  | "recently_done"
  | "approaching"
  | "due"
  | "overdue";

export interface AnnualReviewDerivedState {
  readonly bucket: AnnualReviewBucket;
  /** Most-recent finalized-meeting timestamp, or undefined. */
  readonly mostRecentFinalizedAt: string | undefined;
  /** Days since most-recent finalization, or undefined. */
  readonly daysSinceFinalized: number | undefined;
  /** Days until / past the 365-day mark (negative = overdue). */
  readonly daysToAnnual: number | undefined;
  /** When the next annual review SHOULD happen, ISO. */
  readonly nextAnnualBy: string | undefined;
}

export function deriveAnnualReviewState(args: {
  /** ISO timestamps of every finalized meeting for this student. */
  readonly finalizedMeetingTimestamps: readonly string[];
  /** ISO "now" — pass to keep the function pure. */
  readonly now: string;
}): AnnualReviewDerivedState {
  const now = Date.parse(args.now);
  if (Number.isNaN(now)) {
    return {
      bucket: "no_finalized",
      mostRecentFinalizedAt: undefined,
      daysSinceFinalized: undefined,
      daysToAnnual: undefined,
      nextAnnualBy: undefined,
    };
  }
  const validTimestamps = args.finalizedMeetingTimestamps
    .map((t) => ({ iso: t, ms: Date.parse(t) }))
    .filter((x) => !Number.isNaN(x.ms));
  if (validTimestamps.length === 0) {
    return {
      bucket: "no_finalized",
      mostRecentFinalizedAt: undefined,
      daysSinceFinalized: undefined,
      daysToAnnual: undefined,
      nextAnnualBy: undefined,
    };
  }
  // Most-recent = max ms.
  let mostRecent = validTimestamps[0];
  if (mostRecent === undefined) {
    return {
      bucket: "no_finalized",
      mostRecentFinalizedAt: undefined,
      daysSinceFinalized: undefined,
      daysToAnnual: undefined,
      nextAnnualBy: undefined,
    };
  }
  for (const t of validTimestamps) {
    if (t.ms > mostRecent.ms) mostRecent = t;
  }
  const daysSinceFinalized = Math.floor((now - mostRecent.ms) / DAY_MS);
  const daysToAnnual = OVERDUE_THRESHOLD_DAYS - daysSinceFinalized;
  const nextAnnualBy = new Date(
    mostRecent.ms + OVERDUE_THRESHOLD_DAYS * DAY_MS,
  ).toISOString();
  let bucket: AnnualReviewBucket;
  if (daysSinceFinalized < APPROACHING_THRESHOLD_DAYS) {
    bucket = "recently_done";
  } else if (daysSinceFinalized < DUE_THRESHOLD_DAYS) {
    bucket = "approaching";
  } else if (daysSinceFinalized < OVERDUE_THRESHOLD_DAYS) {
    bucket = "due";
  } else {
    bucket = "overdue";
  }
  return {
    bucket,
    mostRecentFinalizedAt: mostRecent.iso,
    daysSinceFinalized,
    daysToAnnual,
    nextAnnualBy,
  };
}
