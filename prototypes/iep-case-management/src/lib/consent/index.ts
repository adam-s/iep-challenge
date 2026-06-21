/**
 * Consent workflow — ADR-0004.
 *
 * Three IDEA consent events (§300.300):
 *   - initial_evaluation   parental consent before FIE
 *   - initial_services     parental consent before special-ed services begin
 *   - reevaluation         parental consent before reeval (waivable in writing)
 *
 * Plus Medicaid annual consent per OBL-053.
 *
 * Critical sequencing rules (enforced by validators here):
 *   1. PWN must precede consent for the same action (§300.300(a)).
 *      A consent record's `precedingPwnId` must point to a delivered PWN
 *      covering the matching scope/action.
 *   2. Revocation of initial-services consent triggers automatic cessation-
 *      of-services PWN per OBL-048. The revocation path emits a draft PWN
 *      that the case manager must finalize and deliver.
 */

export type ConsentType =
  | "initial_evaluation"
  | "initial_services"
  | "reevaluation"
  | "amendment_without_meeting"
  | "meeting_participation"
  | "records_release"
  | "outside_agency_participation"
  | "medicaid_annual";

export type ConsentStatus =
  | "requested"
  | "received"
  | "refused"
  | "revoked"
  | "expired"
  | "not_required_exception"
  | "nonresponse_after_reasonable_effort";

export interface ConsentRecord {
  id: string;
  consentType: ConsentType;
  status: ConsentStatus;
  studentId: string;
  consentingPartyPersonId?: string;
  consentingPartyKind: "parent" | "guardian" | "self_student" | "agency";
  precedingPwnId?: string;
  /** Trigger for the consent event (proposed action). */
  actionDescription?: string;
  requestedAt?: string;
  effectiveAt?: string;
  revokedAt?: string;
}

export interface DeliveredPwn {
  id: string;
  triggerScope: "identification" | "evaluation" | "placement" | "fape_provision";
  status: "drafted" | "delivered" | "acknowledged" | "unacknowledged_after_window";
  studentId: string;
  deliveredAt?: string;
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * §300.300(a): PWN must precede consent. Reject creation of a consent record
 * that does not reference a delivered PWN for the same student covering the
 * matching scope.
 */
export function validateConsentOrdering(args: {
  consent: Pick<ConsentRecord, "consentType" | "studentId" | "precedingPwnId">;
  pwnsForStudent: DeliveredPwn[];
}): ValidationResult {
  // Some consent types do not require a preceding PWN (records_release,
  // outside_agency_participation, medicaid_annual). Initial-services and
  // initial-evaluation and reevaluation DO.
  const requiresPwn: ConsentType[] = [
    "initial_evaluation",
    "initial_services",
    "reevaluation",
  ];
  if (!requiresPwn.includes(args.consent.consentType)) return { ok: true };

  if (!args.consent.precedingPwnId) {
    return {
      ok: false,
      reason: `§300.300(a) — ${args.consent.consentType} consent requires a preceding delivered PWN (precedingPwnId is unset)`,
    };
  }
  const pwn = args.pwnsForStudent.find((p) => p.id === args.consent.precedingPwnId);
  if (!pwn) return { ok: false, reason: "preceding PWN not found for this student" };
  if (pwn.studentId !== args.consent.studentId)
    return { ok: false, reason: "preceding PWN is for a different student" };
  if (pwn.status === "drafted")
    return {
      ok: false,
      reason: "preceding PWN has not yet been delivered (status=drafted)",
    };
  const expectedScope = expectedPwnScopeFor(args.consent.consentType);
  if (pwn.triggerScope !== expectedScope) {
    return {
      ok: false,
      reason: `preceding PWN scope (${pwn.triggerScope}) does not match consent type (${args.consent.consentType} expects ${expectedScope})`,
    };
  }
  return { ok: true };
}

function expectedPwnScopeFor(c: ConsentType): DeliveredPwn["triggerScope"] {
  switch (c) {
    case "initial_evaluation":
    case "reevaluation":
      return "evaluation";
    case "initial_services":
      return "fape_provision";
    default:
      return "fape_provision";
  }
}

/**
 * OBL-048: revoking initial-services consent triggers automatic cessation-
 * of-services PWN. Returns a draft scaffold that the case manager finalizes
 * and delivers. Caller is responsible for actually creating the PWN row.
 */
export function cessationOfServicesPwnDraft(args: {
  revokedConsent: ConsentRecord;
  district: { proceduralSafeguardsStatement: string; parentAssistanceSources: string };
}): {
  triggerEvent: "propose_change";
  triggerScope: "fape_provision";
  actionDescription: string;
  rationale: string;
  evaluationBasis: Array<{ kind: string; reference: string }>;
  proceduralSafeguardsStatement: string;
  parentAssistanceSources: string;
  optionsConsidered: Array<{ option: string; reasonRejected: string }>;
  otherRelevantFactors: string;
  parentLanguage: string;
} {
  return {
    triggerEvent: "propose_change",
    triggerScope: "fape_provision",
    actionDescription:
      "Cease provision of special education and related services. Parent has revoked consent for the continued provision of services under IDEA Part B.",
    rationale:
      "Pursuant to 34 CFR §300.300(b)(4) and OBL-048, the LEA must cease services upon written revocation of consent for the continued provision of special education. The LEA does not concede the student is no longer a child with a disability; the student returns to general education without the protections of an IEP.",
    evaluationBasis: [
      { kind: "revocation_letter", reference: args.revokedConsent.id },
    ],
    proceduralSafeguardsStatement: args.district.proceduralSafeguardsStatement,
    parentAssistanceSources: args.district.parentAssistanceSources,
    optionsConsidered: [
      { option: "continue current services", reasonRejected: "parent revoked consent in writing" },
    ],
    otherRelevantFactors:
      "The LEA cannot use mediation or due-process procedures to override a written revocation of consent. After cessation, future request for services restarts the eligibility process.",
    parentLanguage: "en",
  };
}
