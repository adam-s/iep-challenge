import { describe, it, expect, expectTypeOf } from "vitest";
import { ACTS, defineActs, type ActName, type IntentOf } from "./acts";

describe("acts registry", () => {
  it("preserves literal types via defineActs", () => {
    const r = defineActs({
      "x.do": { intents: [] },
      "x.choose": { intents: ["a", "b"] },
    } as const);
    expectTypeOf(r["x.choose"].intents).toEqualTypeOf<readonly ["a", "b"]>();
  });

  it("Phase A acts exist with the expected intents", () => {
    // These are the acts the evaluation-pipeline workflow needs. Keep
    // this in sync with apps/control-room/workflows/evaluation-pipeline.json.
    expect(ACTS["evaluation.create"].intents).toEqual([]);
    expect(ACTS["evaluation.record-reed"].intents).toEqual([]);
    expect(ACTS["evaluation.transition"].intents).toEqual([
      "in_progress",
      "report_drafted",
      "report_finalized",
      "eligibility_determined",
    ]);
  });

  it("IntentOf resolves to the union of declared intents", () => {
    expectTypeOf<IntentOf<"evaluation.transition">>().toEqualTypeOf<
      "in_progress" | "report_drafted" | "report_finalized" | "eligibility_determined"
    >();
    expectTypeOf<IntentOf<"evaluation.create">>().toEqualTypeOf<never>();
  });

  it("every act entry has a well-formed intents array", () => {
    for (const [name, def] of Object.entries(ACTS)) {
      expect(Array.isArray(def.intents), `${name}.intents must be an array`).toBe(true);
      for (const intent of def.intents) {
        expect(
          typeof intent === "string" && intent.length > 0,
          `${name} has malformed intent: ${JSON.stringify(intent)}`,
        ).toBe(true);
      }
    }
  });

  it("every act name follows <domain>.<action> kebab-naming", () => {
    // Each act name is rendered into `data-act` attributes and referenced
    // verbatim from workflow JSON. The convention keeps them grep-able and
    // self-segregating by domain prefix.
    const NAMING = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;
    for (const name of Object.keys(ACTS) as ActName[]) {
      expect(NAMING.test(name), `act "${name}" violates <domain>.<action> kebab convention`).toBe(true);
    }
  });
});
