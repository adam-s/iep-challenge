import { describe, expect, it } from "vitest";
import { applyTexasFormFilter } from "@/components/capture/texas-form-picker";
import type { Goal } from "@/components/capture/types";

const G = (
  partial: Partial<Goal> & Pick<Goal, "id" | "domain" | "measurementType">,
): Goal => ({
  tenantId: "t-test",
  statement: "test goal",
  baseline: null,
  target: null,
  criterionValue: null,
  criterionUnit: null,
  reportingCadence: null,
  ...partial,
});

const fixture: Goal[] = [
  G({ id: "1", domain: "academic", measurementType: "percent" }),
  G({ id: "2", domain: "academic", measurementType: "trial" }),
  G({ id: "3", domain: "behavior", measurementType: "frequency" }),
  G({ id: "4", domain: "academic", measurementType: "rate" }),
  G({ id: "5", domain: "behavior", measurementType: "duration" }),
  G({ id: "6", domain: "behavior", measurementType: "interval" }),
  G({ id: "7", domain: "communication", measurementType: "rubric" }),
];

describe("applyTexasFormFilter", () => {
  it("returns all goals when filter.kind = 'all'", () => {
    expect(applyTexasFormFilter(fixture, { kind: "all" })).toHaveLength(7);
  });

  it("Trial-by-Trial card matches both 'trial' and 'percent' goals", () => {
    const out = applyTexasFormFilter(fixture, {
      kind: "measurement",
      measurementType: "trial",
    });
    expect(out.map((g) => g.id).sort()).toEqual(["1", "2"]);
  });

  it("Frequency card also matches 'rate' (Texas treats rate as derived from frequency)", () => {
    const out = applyTexasFormFilter(fixture, {
      kind: "measurement",
      measurementType: "frequency",
    });
    expect(out.map((g) => g.id).sort()).toEqual(["3", "4"]);
  });

  it("Interval card matches only 'interval'", () => {
    const out = applyTexasFormFilter(fixture, {
      kind: "measurement",
      measurementType: "interval",
    });
    expect(out.map((g) => g.id)).toEqual(["6"]);
  });

  it("Task Analysis (rubric) does not bleed across domains", () => {
    const out = applyTexasFormFilter(fixture, {
      kind: "measurement",
      measurementType: "rubric",
    });
    expect(out.map((g) => g.id)).toEqual(["7"]);
  });
});
