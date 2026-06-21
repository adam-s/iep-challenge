import { describe, expect, it } from "vitest";
import { PALETTE } from "@iep/widgets/registry";
import { NON_SCORING_KINDS, SCORERS, scoreResult } from "./score";

/**
 * Scoring coverage — every widget kind in the registry must be
 * explicitly classified: either it has a scorer (contributes to
 * charts/PDF) or it is consciously non-scoring. A new widget kind
 * fails here until classified, instead of silently scoring as null
 * and vanishing from every report.
 */

describe("widget scoring coverage", () => {
  it("classifies every registry kind as scoring or non-scoring", () => {
    const unclassified = PALETTE.map((w) => w.kind).filter(
      (kind) => !(kind in SCORERS) && !NON_SCORING_KINDS.has(kind),
    );
    expect(
      unclassified,
      `New widget kind(s) need a scorer in SCORERS or an entry in ` +
        `NON_SCORING_KINDS (src/lib/score.ts): ${unclassified.join(", ")}`,
    ).toEqual([]);
  });

  it("has no stale kinds that the registry no longer ships", () => {
    const registryKinds = new Set(PALETTE.map((w) => w.kind));
    const stale = [...Object.keys(SCORERS), ...NON_SCORING_KINDS].filter(
      (kind) => !registryKinds.has(kind),
    );
    expect(stale).toEqual([]);
  });

  it("scoreResult walks template order and returns the first scoreable value", () => {
    const items = [
      { instanceId: "note", kind: "text-note", config: {} },
      { instanceId: "ct", kind: "counter", config: {} },
    ];
    const score = scoreResult(
      { note: { text: "warmup" }, ct: { count: 7 } },
      items,
      "count",
    );
    expect(score).toBe(7);
  });

  it("returns null when no widget in the template can score", () => {
    const items = [{ instanceId: "note", kind: "text-note", config: {} }];
    expect(scoreResult({ note: { text: "n" } }, items, "count")).toBeNull();
  });
});
