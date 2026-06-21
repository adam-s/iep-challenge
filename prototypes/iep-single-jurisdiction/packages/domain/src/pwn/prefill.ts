// Lifted verbatim from prototypes/iep-case-management/src/lib/pwn/prefill.ts.
// PWN prefill data — pure constants + lookup. Maps an obligation kind
// (e.g. ?obligation=annual_review on /pwns/new) to a partially-filled
// §300.503(b) draft so the case manager isn't starting from a blank
// page for the common cases.

import type { PwnScope, PwnTrigger } from "./index";

export type ObligationKind =
  | "annual_review"
  | "triennial_reevaluation"
  | "initial_evaluation"
  | "placement_change"
  | "service_change"
  | "consent_required";

export interface PwnPrefill {
  triggerEvent: PwnTrigger;
  triggerScope: PwnScope;
  actionDescription: string;
  rationale: string;
  evaluationBasis: Array<{
    kind: string;
    reference: string;
    reviewedAt: string;
  }>;
  optionsConsidered: Array<{ option: string; reasonRejected: string }>;
}

const PREFILLS: Record<ObligationKind, PwnPrefill> = {
  annual_review: {
    triggerEvent: "propose_change",
    triggerScope: "fape_provision",
    actionDescription:
      "Schedule the student's annual ARD meeting to review current IEP goals, services, and placement, and to propose a renewed IEP for the upcoming year.",
    rationale:
      "An annual review of the IEP is required within 365 calendar days of the prior ARD. The team will review goal progress, accommodations, and least-restrictive-environment placement, and update the plan based on current data.",
    evaluationBasis: [
      { kind: "progress_report", reference: "", reviewedAt: "" },
      { kind: "teacher_input", reference: "", reviewedAt: "" },
    ],
    optionsConsidered: [
      {
        option: "Continue the current IEP without an annual review",
        reasonRejected:
          "An annual review is legally required; continuing without one extends the compliance gap and prevents the team from updating goals based on recent data.",
      },
    ],
  },
  triennial_reevaluation: {
    triggerEvent: "propose_change",
    triggerScope: "evaluation",
    actionDescription:
      "Conduct a triennial reevaluation (Full Individual Evaluation) to determine continued eligibility for special education services and to update present levels of performance.",
    rationale:
      "A reevaluation must occur at least once every three years unless the parent and district agree it is not necessary. The reevaluation will inform continued eligibility and the development of new goals and services.",
    evaluationBasis: [
      { kind: "prior_evaluation", reference: "", reviewedAt: "" },
    ],
    optionsConsidered: [
      {
        option: "Waive the triennial reevaluation",
        reasonRejected:
          "Current data is insufficient to support continued eligibility without an updated comprehensive evaluation.",
      },
    ],
  },
  initial_evaluation: {
    triggerEvent: "propose_initiate",
    triggerScope: "evaluation",
    actionDescription:
      "Conduct a Full Individual Evaluation (FIE) to determine whether the student meets eligibility for special education services under IDEA.",
    rationale:
      "Based on referral data, the team has reason to suspect the student may have a disability that affects access to the general education curriculum. An evaluation is required before eligibility can be determined.",
    evaluationBasis: [{ kind: "referral", reference: "", reviewedAt: "" }],
    optionsConsidered: [
      {
        option: "Decline to evaluate",
        reasonRejected:
          "Existing data is insufficient to rule in or out a disability; an evaluation is required to make an informed eligibility decision.",
      },
    ],
  },
  placement_change: {
    triggerEvent: "propose_change",
    triggerScope: "placement",
    actionDescription:
      "Propose a change in the student's educational placement.",
    rationale:
      "The team has determined the current placement no longer provides the least restrictive environment in which the student can make appropriate progress on IEP goals.",
    evaluationBasis: [
      { kind: "progress_report", reference: "", reviewedAt: "" },
    ],
    optionsConsidered: [
      {
        option: "Maintain the current placement",
        reasonRejected:
          "Current data shows the student is not making appropriate progress in the current placement.",
      },
    ],
  },
  service_change: {
    triggerEvent: "propose_change",
    triggerScope: "fape_provision",
    actionDescription:
      "Propose a change to the type, frequency, or duration of related services on the IEP.",
    rationale:
      "Based on current progress data and team input, the existing service plan should be updated to better support the student's goals.",
    evaluationBasis: [
      { kind: "progress_report", reference: "", reviewedAt: "" },
    ],
    optionsConsidered: [
      {
        option: "Maintain the current service plan",
        reasonRejected:
          "Current data indicates the existing services are not producing expected progress.",
      },
    ],
  },
  consent_required: {
    triggerEvent: "propose_initiate",
    triggerScope: "identification",
    actionDescription:
      "Seek parental consent before initial provision of special education and related services.",
    rationale:
      "Parental consent is required before initiating special education services for a student newly determined eligible under IDEA.",
    evaluationBasis: [
      { kind: "eligibility_determination", reference: "", reviewedAt: "" },
    ],
    optionsConsidered: [
      {
        option: "Begin services without parental consent",
        reasonRejected:
          "IDEA requires informed parental consent prior to initial provision of services.",
      },
    ],
  },
};

export function prefillFromObligation(
  kind: ObligationKind | string | null | undefined,
): PwnPrefill | null {
  if (!kind) return null;
  return (PREFILLS as Record<string, PwnPrefill>)[kind] ?? null;
}

export function isObligationKind(s: string): s is ObligationKind {
  return s in PREFILLS;
}
