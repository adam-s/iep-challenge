// Tests for the goal-builder phrase palette. The mutation tester
// confirmed that returning [] or ignoring the slot filter both survive
// every other validation surface, so explicit assertions are the only
// way to catch a future regression.

import { describe, expect, it } from "vitest";
import {
  PALETTE,
  paletteFor,
  type PalettePhrase,
} from "./phrase-palette";

describe("PALETTE shape", () => {
  it("has at least one phrase per slot", () => {
    const slots: PalettePhrase["slot"][] = [
      "timeframe",
      "conditions",
      "observable_behavior",
      "criterion",
    ];
    for (const slot of slots) {
      expect(PALETTE.filter((p) => p.slot === slot).length).toBeGreaterThan(0);
    }
  });

  it("uses unique chip ids", () => {
    const ids = PALETTE.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("paletteFor", () => {
  it("returns only chips for the requested slot", () => {
    expect(paletteFor("timeframe", {}).every((p) => p.slot === "timeframe"))
      .toBe(true);
    expect(paletteFor("criterion", {}).every((p) => p.slot === "criterion"))
      .toBe(true);
  });

  it("returns a non-empty list with no filter", () => {
    expect(paletteFor("timeframe", {}).length).toBeGreaterThan(0);
    expect(paletteFor("conditions", {}).length).toBeGreaterThan(0);
  });

  it("ranks domain-targeted chips before unscoped chips when domain is set", () => {
    const out = paletteFor("conditions", { domain: "behavior" });
    const firstBehaviorIdx = out.findIndex((p) => p.domains?.includes("behavior"));
    const firstUnscopedIdx = out.findIndex((p) => !p.domains);
    // A behavior-scoped chip exists in the seed data.
    expect(firstBehaviorIdx).toBeGreaterThan(-1);
    expect(firstUnscopedIdx).toBeGreaterThan(-1);
    expect(firstBehaviorIdx).toBeLessThan(firstUnscopedIdx);
  });

  it("ranks measurement-targeted chips before unscoped chips when measurement is set", () => {
    const out = paletteFor("criterion", { measurement: "rate" });
    const firstRate = out.findIndex((p) => p.measurements?.includes("rate"));
    const firstUnscoped = out.findIndex((p) => !p.measurements);
    expect(firstRate).toBeGreaterThan(-1);
    if (firstUnscoped > -1) {
      expect(firstRate).toBeLessThan(firstUnscoped);
    }
  });

  it("still returns mismatched-scope chips, just ranked last", () => {
    const all = paletteFor("conditions", {});
    const filtered = paletteFor("conditions", { domain: "academic" });
    expect(filtered.length).toBe(all.length);
  });
});
