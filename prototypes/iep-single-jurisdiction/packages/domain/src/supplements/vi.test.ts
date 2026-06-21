import { describe, expect, it } from "vitest";
import {
  VI_ECC_AREAS,
  VI_EVALUATIONS,
  type ViEccArea,
  type ViEvaluation,
  type ViSupplement,
  validateViSupplement,
} from "./vi";

function withEvalsAndEcc(): ViSupplement {
  return {
    evaluationsCompleted: Object.fromEntries(
      VI_EVALUATIONS.map((e) => [e, true]),
    ) as Record<ViEvaluation, boolean>,
    eccAreasAddressed: Object.fromEntries(
      VI_ECC_AREAS.map((a) => [a, true]),
    ) as Record<ViEccArea, boolean>,
    brailleStatus: "required",
    recordedAt: "",
  };
}

describe("VI supplement", () => {
  it("flags missing evaluations and ECC areas", () => {
    const s: ViSupplement = {
      evaluationsCompleted: Object.fromEntries(
        VI_EVALUATIONS.map((e) => [e, false]),
      ) as Record<ViEvaluation, boolean>,
      eccAreasAddressed: Object.fromEntries(
        VI_ECC_AREAS.map((a) => [a, false]),
      ) as Record<ViEccArea, boolean>,
      brailleStatus: "required",
      recordedAt: "",
    };
    const r = validateViSupplement(s);
    expect(r.ok).toBe(false);
    expect(r.missingEvaluations).toEqual([...VI_EVALUATIONS]);
    expect(r.missingEccAreas).toEqual([...VI_ECC_AREAS]);
  });

  it("braille required + all evals + all ECC = ok", () => {
    expect(validateViSupplement(withEvalsAndEcc()).ok).toBe(true);
  });

  it("braille exempted without rationale + evidence is incomplete", () => {
    const s = withEvalsAndEcc();
    s.brailleStatus = "exempted_by_ard";
    const r = validateViSupplement(s);
    expect(r.brailleExemptionIncomplete).toBe(true);
    expect(r.ok).toBe(false);
  });

  it("braille exempted with rationale + evidence = ok", () => {
    const s = withEvalsAndEcc();
    s.brailleStatus = "exempted_by_ard";
    s.brailleExemptionRationale = "Per literacy-media evaluation 2025-09-15.";
    s.brailleExemptionEvidenceRef = "lme-2025-09-15-A";
    expect(validateViSupplement(s).ok).toBe(true);
  });
});
