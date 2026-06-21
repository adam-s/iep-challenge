// OBL-009 — deterministic narrative prefill for a single goal's progress
// entry. Summarizes the *author's own* recent measurements; never invents
// numbers or trends. If there's no data, returns null and the caller
// surfaces "No measurements to summarize" rather than fabricating a draft.

export type PrefillMeasurement = {
  capturedAt: Date;
  /** Raw value as captured (e.g. "92" or "92 WCPM"). */
  value: string | null;
  rubric: string | null;
};

export type PrefillInput = {
  goalStatement: string;
  baseline: string | null;
  target: string | null;
  measurements: PrefillMeasurement[];
};

export type PrefillResult = {
  narrative: string;
  measurementCount: number;
  trend: "up" | "down" | "flat" | "insufficient_data";
};

/** Try to extract a leading numeric value (e.g. "92" out of "92 WCPM"). */
function asNumeric(v: string | null): number | null {
  if (!v) return null;
  const m = v.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function shortDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Build a one-paragraph narrative from up to 5 most-recent measurements.
 * Trend is computed from the linear sign of (newest − oldest) across the
 * window; flat == newest within 5% of oldest.
 */
export function buildPrefill(input: PrefillInput): PrefillResult | null {
  if (input.measurements.length === 0) return null;
  const recent = [...input.measurements]
    .sort((a, b) => b.capturedAt.getTime() - a.capturedAt.getTime())
    .slice(0, 5)
    .reverse(); // oldest-first within the window

  const numerics = recent
    .map((m) => asNumeric(m.value))
    .filter((n): n is number => n !== null);
  const baselineNum = asNumeric(input.baseline);
  const targetNum = asNumeric(input.target);

  const valuesList = recent
    .map((m) => `${shortDate(m.capturedAt)}: ${m.value ?? m.rubric ?? "—"}`)
    .join("; ");

  let trend: PrefillResult["trend"] = "insufficient_data";
  let trendPhrase = "";
  if (numerics.length >= 2) {
    const first = numerics[0];
    const last = numerics[numerics.length - 1];
    const pct = first === 0 ? Math.sign(last - first) : (last - first) / Math.abs(first);
    if (Math.abs(pct) < 0.05) {
      trend = "flat";
      trendPhrase = `Performance is flat across the window (${first} → ${last}).`;
    } else if (pct > 0) {
      trend = "up";
      trendPhrase = `Trending upward (${first} → ${last}).`;
    } else {
      trend = "down";
      trendPhrase = `Trending downward (${first} → ${last}).`;
    }
  }

  const baselinePhrase =
    baselineNum != null && numerics.length > 0
      ? ` Baseline was ${baselineNum}; most recent ${numerics[numerics.length - 1]}.`
      : "";
  const targetPhrase =
    targetNum != null && numerics.length > 0
      ? numerics[numerics.length - 1] >= targetNum
        ? ` At/above target of ${targetNum}.`
        : ` Below target of ${targetNum}.`
      : "";

  const intro = `Captured ${input.measurements.length} measurement${
    input.measurements.length === 1 ? "" : "s"
  } this window (${valuesList}).`;
  const narrative = [intro, trendPhrase, baselinePhrase + targetPhrase]
    .filter((s) => s && s.trim())
    .join(" ")
    .trim();

  return {
    narrative,
    measurementCount: input.measurements.length,
    trend,
  };
}
