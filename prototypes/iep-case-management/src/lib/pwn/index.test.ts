import { describe, expect, it } from "vitest";
import {
  generatePwnDraft,
  type PwnDraft,
  spanishMandatoryRouting,
  validatePwn,
} from "./index";

function fullDraft(overrides: Partial<PwnDraft> = {}): PwnDraft {
  return {
    triggerEvent: "propose_change",
    triggerScope: "fape_provision",
    parentLanguage: "en",
    actionDescription: "Add 30 minutes of SLP services per week",
    rationale: "Articulation goal requires direct instruction",
    evaluationBasis: [{ kind: "speech_evaluation", reference: "fie-2026-01", reviewedAt: "2026-01-15" }],
    proceduralSafeguardsStatement: "You have procedural safeguards under IDEA Part B. See attached.",
    parentAssistanceSources: "Contact Parent Information Center at 1-800-...",
    optionsConsidered: [{ option: "no change", reasonRejected: "Goal not progressing" }],
    otherRelevantFactors: "None.",
    ...overrides,
  };
}

describe("validatePwn", () => {
  it("accepts a fully populated draft", () => {
    expect(validatePwn(fullDraft())).toEqual({ ok: true });
  });

  it("rejects when actionDescription is empty", () => {
    const r = validatePwn(fullDraft({ actionDescription: "" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join(" ")).toMatch(/actionDescription/);
  });

  it("rejects when evaluationBasis is empty array", () => {
    const r = validatePwn(fullDraft({ evaluationBasis: [] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join(" ")).toMatch(/evaluationBasis/);
  });

  it("rejects when optionsConsidered is empty array", () => {
    const r = validatePwn(fullDraft({ optionsConsidered: [] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join(" ")).toMatch(/optionsConsidered/);
  });

  it("collects all missing reasons (does not short-circuit)", () => {
    const r = validatePwn(
      fullDraft({
        actionDescription: "",
        rationale: "",
        otherRelevantFactors: "  ",
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.length).toBe(3);
  });

  it("rejects whitespace-only strings", () => {
    const r = validatePwn(fullDraft({ rationale: "   " }));
    expect(r.ok).toBe(false);
  });
});

describe("spanishMandatoryRouting", () => {
  it("flags Spanish-language parents for translation per OBL-021", () => {
    const r = spanishMandatoryRouting("es");
    expect(r.requiresTranslation).toBe(true);
    expect(r.deliveryLanguages).toContain("es");
  });

  it("English-language parent needs no translation", () => {
    const r = spanishMandatoryRouting("en");
    expect(r.requiresTranslation).toBe(false);
  });

  it("Other native languages require translation (LEA decides feasibility)", () => {
    const r = spanishMandatoryRouting("vi");
    expect(r.requiresTranslation).toBe(true);
  });

  it("Tolerates locale suffix like en-US / es-MX", () => {
    expect(spanishMandatoryRouting("en-US").requiresTranslation).toBe(false);
    expect(spanishMandatoryRouting("es-MX").requiresTranslation).toBe(true);
  });
});

describe("generatePwnDraft", () => {
  it("populates actionDescription from diff field changes", () => {
    const draft = generatePwnDraft({
      trigger: "propose_change",
      scope: "fape_provision",
      diff: {
        fieldChanges: [
          { field: "service_plan.slp_weekly_minutes", before: "60", after: "90" },
        ],
        evaluationReferences: [{ kind: "speech_evaluation", reference: "fie-2026-01" }],
      },
      parentLanguage: "en",
      district: {
        proceduralSafeguardsStatement: "stmt",
        parentAssistanceSources: "src",
      },
    });
    expect(draft.actionDescription).toContain("60");
    expect(draft.actionDescription).toContain("90");
    expect(draft.evaluationBasis.length).toBe(1);
  });

  it("emits a draft that fails validation until rationale + options filled", () => {
    const draft = generatePwnDraft({
      trigger: "propose_change",
      scope: "placement",
      diff: {
        fieldChanges: [{ field: "placement", before: "general_ed", after: "resource_room" }],
        evaluationReferences: [{ kind: "iep_review", reference: "ardv-2026-01" }],
      },
      parentLanguage: "en",
      district: { proceduralSafeguardsStatement: "stmt", parentAssistanceSources: "src" },
    });
    expect(validatePwn(draft).ok).toBe(false);
  });
});
