import { describe, expect, it } from "vitest";
import {
  cessationOfServicesPwnDraft,
  type ConsentRecord,
  type DeliveredPwn,
  validateConsentOrdering,
} from "./index";

const STUDENT = "s-1";

const deliveredEvalPwn: DeliveredPwn = {
  id: "pwn-eval-1",
  triggerScope: "evaluation",
  status: "delivered",
  studentId: STUDENT,
  deliveredAt: "2026-01-10",
};

const deliveredServicesPwn: DeliveredPwn = {
  id: "pwn-svc-1",
  triggerScope: "fape_provision",
  status: "delivered",
  studentId: STUDENT,
  deliveredAt: "2026-02-10",
};

const draftedPwn: DeliveredPwn = {
  id: "pwn-draft-1",
  triggerScope: "evaluation",
  status: "drafted",
  studentId: STUDENT,
};

describe("validateConsentOrdering", () => {
  it("accepts initial_evaluation consent with delivered evaluation PWN", () => {
    const consent: Pick<ConsentRecord, "consentType" | "studentId" | "precedingPwnId"> = {
      consentType: "initial_evaluation",
      studentId: STUDENT,
      precedingPwnId: deliveredEvalPwn.id,
    };
    expect(
      validateConsentOrdering({ consent, pwnsForStudent: [deliveredEvalPwn] }),
    ).toEqual({ ok: true });
  });

  it("rejects initial_evaluation consent without a precedingPwnId", () => {
    const consent: Pick<ConsentRecord, "consentType" | "studentId" | "precedingPwnId"> = {
      consentType: "initial_evaluation",
      studentId: STUDENT,
    };
    const r = validateConsentOrdering({ consent, pwnsForStudent: [deliveredEvalPwn] });
    expect(r.ok).toBe(false);
  });

  it("rejects when PWN is still drafted (not delivered)", () => {
    const consent: Pick<ConsentRecord, "consentType" | "studentId" | "precedingPwnId"> = {
      consentType: "initial_evaluation",
      studentId: STUDENT,
      precedingPwnId: draftedPwn.id,
    };
    const r = validateConsentOrdering({ consent, pwnsForStudent: [draftedPwn] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/not yet been delivered/);
  });

  it("rejects when PWN scope mismatches consent type", () => {
    const consent: Pick<ConsentRecord, "consentType" | "studentId" | "precedingPwnId"> = {
      consentType: "initial_services",
      studentId: STUDENT,
      precedingPwnId: deliveredEvalPwn.id, // evaluation, not fape_provision
    };
    const r = validateConsentOrdering({
      consent,
      pwnsForStudent: [deliveredEvalPwn],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/scope/);
  });

  it("accepts initial_services consent with fape_provision PWN", () => {
    const consent: Pick<ConsentRecord, "consentType" | "studentId" | "precedingPwnId"> = {
      consentType: "initial_services",
      studentId: STUDENT,
      precedingPwnId: deliveredServicesPwn.id,
    };
    expect(
      validateConsentOrdering({
        consent,
        pwnsForStudent: [deliveredServicesPwn],
      }),
    ).toEqual({ ok: true });
  });

  it("does not require a preceding PWN for records_release or medicaid_annual", () => {
    expect(
      validateConsentOrdering({
        consent: { consentType: "records_release", studentId: STUDENT },
        pwnsForStudent: [],
      }),
    ).toEqual({ ok: true });
    expect(
      validateConsentOrdering({
        consent: { consentType: "medicaid_annual", studentId: STUDENT },
        pwnsForStudent: [],
      }),
    ).toEqual({ ok: true });
  });
});

describe("cessationOfServicesPwnDraft", () => {
  it("emits a complete-shape draft with revocation reference", () => {
    const revoked: ConsentRecord = {
      id: "c-1",
      consentType: "initial_services",
      status: "revoked",
      studentId: STUDENT,
      consentingPartyKind: "parent",
      revokedAt: "2026-04-15",
    };
    const d = cessationOfServicesPwnDraft({
      revokedConsent: revoked,
      district: { proceduralSafeguardsStatement: "stmt", parentAssistanceSources: "src" },
    });
    expect(d.triggerScope).toBe("fape_provision");
    expect(d.evaluationBasis[0].reference).toBe("c-1");
    expect(d.actionDescription).toMatch(/[Cc]ease/);
    expect(d.optionsConsidered.length).toBeGreaterThan(0);
  });
});
