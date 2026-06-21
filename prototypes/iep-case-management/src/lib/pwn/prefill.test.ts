import { describe, expect, it } from "vitest";
import {
  isObligationKind,
  prefillFromObligation,
} from "./prefill";

describe("prefillFromObligation", () => {
  it("returns null for missing / unknown kinds", () => {
    expect(prefillFromObligation(null)).toBeNull();
    expect(prefillFromObligation(undefined)).toBeNull();
    expect(prefillFromObligation("")).toBeNull();
    expect(prefillFromObligation("not_a_thing")).toBeNull();
  });

  it("maps annual_review to propose_change × fape_provision with a non-empty action", () => {
    const p = prefillFromObligation("annual_review");
    expect(p).not.toBeNull();
    expect(p!.triggerEvent).toBe("propose_change");
    expect(p!.triggerScope).toBe("fape_provision");
    expect(p!.actionDescription.length).toBeGreaterThan(40);
    expect(p!.rationale.length).toBeGreaterThan(40);
    expect(p!.optionsConsidered.length).toBeGreaterThan(0);
  });

  it("maps initial_evaluation to propose_initiate × evaluation", () => {
    const p = prefillFromObligation("initial_evaluation");
    expect(p!.triggerEvent).toBe("propose_initiate");
    expect(p!.triggerScope).toBe("evaluation");
  });

  it("maps placement_change to propose_change × placement", () => {
    const p = prefillFromObligation("placement_change");
    expect(p!.triggerEvent).toBe("propose_change");
    expect(p!.triggerScope).toBe("placement");
  });
});

describe("isObligationKind", () => {
  it("identifies valid kinds", () => {
    expect(isObligationKind("annual_review")).toBe(true);
    expect(isObligationKind("triennial_reevaluation")).toBe(true);
  });

  it("rejects unknowns", () => {
    expect(isObligationKind("nope")).toBe(false);
  });
});
