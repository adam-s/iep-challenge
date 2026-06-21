import { describe, expect, it } from "vitest";
import {
  VI_ECC_AREAS,
  VI_EVALUATIONS,
  validateViSupplement,
  type ViSupplement,
} from "./vi";

function complete(): ViSupplement {
  return {
    evaluationsCompleted: Object.fromEntries(
      VI_EVALUATIONS.map((e) => [e, true]),
    ) as ViSupplement["evaluationsCompleted"],
    brailleStatus: "required",
    eccAreasAddressed: Object.fromEntries(
      VI_ECC_AREAS.map((a) => [a, true]),
    ) as ViSupplement["eccAreasAddressed"],
    recordedAt: "",
  };
}

describe("validateViSupplement", () => {
  it("null supplement: not OK, missing everything", () => {
    const r = validateViSupplement(null);
    expect(r.ok).toBe(false);
    expect(r.missingEvaluations).toHaveLength(VI_EVALUATIONS.length);
    expect(r.missingEccAreas).toHaveLength(VI_ECC_AREAS.length);
  });
  it("complete + braille required: OK", () => {
    const r = validateViSupplement(complete());
    expect(r.ok).toBe(true);
  });
  it("missing one evaluation: not OK and surfaces which one", () => {
    const s = complete();
    s.evaluationsCompleted.learning_media_assessment = false;
    const r = validateViSupplement(s);
    expect(r.ok).toBe(false);
    expect(r.missingEvaluations).toEqual(["learning_media_assessment"]);
  });
  it("missing one ECC area: not OK and surfaces which one", () => {
    const s = complete();
    s.eccAreasAddressed.self_determination = false;
    const r = validateViSupplement(s);
    expect(r.ok).toBe(false);
    expect(r.missingEccAreas).toEqual(["self_determination"]);
  });
  it("braille exempted without rationale + evidence: brailleExemptionIncomplete", () => {
    const s = complete();
    s.brailleStatus = "exempted_by_ard";
    const r = validateViSupplement(s);
    expect(r.brailleExemptionIncomplete).toBe(true);
    expect(r.ok).toBe(false);
  });
  it("braille exempted WITH rationale + evidence: OK", () => {
    const s = complete();
    s.brailleStatus = "exempted_by_ard";
    s.brailleExemptionRationale = "Literacy-media evaluation 2026-05 showed print primary, no functional vision decline projected.";
    s.brailleExemptionEvidenceRef = "lme-2026-05-15-ana";
    const r = validateViSupplement(s);
    expect(r.brailleExemptionIncomplete).toBe(false);
    expect(r.ok).toBe(true);
  });
});
