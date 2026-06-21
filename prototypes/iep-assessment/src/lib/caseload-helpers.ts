// Pure helpers extracted from src/lib/queries/caseload.ts so the
// behavior is testable without a DB. Boundary cases on these helpers
// drive the caseload table's "trend" arrows and the "stale" tile —
// the load-bearing comments in the original query reference these
// invariants explicitly.

export type TrendDirection = "up" | "flat" | "down";

// Trend signal needs a minimum sample size to be meaningful. With one
// log 10 days ago and zero this week, naïve recent-vs-prior screams
// "down" even though the cadence is normal — surfacing that as a glyph
// on the caseload is misleading. Below the floor we return "flat".
//
// recent  = number of interactions in the last 7 days
// prior   = number of interactions in days 8–14
// minSamples = the floor (default 3); when (recent + prior) < minSamples,
//              return "flat" regardless of the comparison.
export function decideTrend(
  recent: number,
  prior: number,
  minSamples = 3,
): TrendDirection {
  if (recent + prior < minSamples) return "flat";
  if (recent > prior) return "up";
  if (recent < prior) return "down";
  return "flat";
}

// "Stale" is `>=` to match the trend bucket window (which uses
// `>= now() - interval '14 days'`). The two cadences cannot drift
// without producing a row whose age says "13d ago" but is also
// colored stale, or vice versa.
//
// `nowMs` is required so callers can inject a fixed clock for tests.
// `lastLoggedAt` is `null` for students who have never been logged.
// A null is always considered stale.
export function isStale(
  lastLoggedAt: string | null,
  thresholdDays: number,
  nowMs: number,
): boolean {
  if (!lastLoggedAt) return true;
  const days = (nowMs - Date.parse(lastLoggedAt)) / 86_400_000;
  return days >= thresholdDays;
}
