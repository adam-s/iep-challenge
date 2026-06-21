// Family-facing labels for the consent_type enum. Lives in @iep/domain
// so the labels travel with the data layer's schema — the matching test
// at consent/labels.test.ts asserts every enum value has a label, so
// adding a new consent_type breaks the build instead of silently
// shipping a raw underscore-stripped value to a parent.
//
// The enum source of truth is packages/data/src/schema/consent.ts
// `consentTypeEnum`. The CONSENT_TYPE_KEYS array below mirrors that;
// the drift test keeps them in lockstep.

export const CONSENT_TYPE_KEYS = [
  "initial_evaluation",
  "initial_services",
  "reevaluation",
  "amendment_without_meeting",
  "meeting_participation",
  "records_release",
  "outside_agency_participation",
] as const;

export type ConsentTypeKey = (typeof CONSENT_TYPE_KEYS)[number];

export const CONSENT_TYPE_LABEL: Record<ConsentTypeKey, string> = {
  initial_evaluation: "Permission to evaluate",
  initial_services: "Permission to start services",
  reevaluation: "Permission to re-evaluate",
  amendment_without_meeting:
    "Permission to change the plan without a meeting",
  meeting_participation: "Permission for someone to take part in a meeting",
  records_release: "Permission to share records",
  outside_agency_participation:
    "Permission for an outside agency to take part",
};

export const CONSENT_TYPE_DETAIL: Record<ConsentTypeKey, string> = {
  initial_evaluation:
    "The team wants to gather information about how your child learns and what support they may need.",
  initial_services:
    "Before the school can start providing the services in the plan, you must agree to begin.",
  reevaluation:
    "The team wants to revisit your child's evaluation to see whether the plan still fits.",
  amendment_without_meeting:
    "The team wants to make a small change to the plan without holding a full meeting. You can say yes, decline, or ask for a meeting instead.",
  meeting_participation:
    "The team wants permission for someone outside the school district to take part in a meeting about your child.",
  records_release:
    "The school wants to share specific records with another provider or organization. You can ask which records and with whom.",
  outside_agency_participation:
    "The school wants permission to invite an outside organization onto the IEP team — e.g., a clinician or community provider.",
};

// Soft fallback for when the database has a row whose consent_type
// hasn't been added to this module yet (mid-deploy of a schema change).
// In normal operation the drift test prevents that state from
// happening, but defensive fallback prevents crash.
const FALLBACK_LABEL = (k: string): string => k.replaceAll("_", " ");
const FALLBACK_DETAIL =
  "The team has asked for your permission. Tap below to decide or ask for more time.";

export function consentTypeLabel(t: string): string {
  return (CONSENT_TYPE_LABEL as Record<string, string>)[t] ?? FALLBACK_LABEL(t);
}

export function consentTypeDetail(t: string): string {
  return (CONSENT_TYPE_DETAIL as Record<string, string>)[t] ?? FALLBACK_DETAIL;
}

// --- consent_status: same drift-guard pattern ----------------------------

export const CONSENT_STATUS_KEYS = [
  "requested",
  "received",
  "refused",
  "revoked",
  "expired",
  "not_required_exception",
  "nonresponse_after_reasonable_effort",
] as const;

export type ConsentStatusKey = (typeof CONSENT_STATUS_KEYS)[number];

export type ConsentStatusTone = "ok" | "warn" | "danger" | "muted";

export interface ConsentStatusPresentation {
  label: string;
  tone: ConsentStatusTone;
}

export const CONSENT_STATUS_PRESENTATION: Record<
  ConsentStatusKey,
  ConsentStatusPresentation
> = {
  requested: { label: "Requested", tone: "warn" },
  received: { label: "Received", tone: "ok" },
  refused: { label: "Refused", tone: "danger" },
  revoked: { label: "Revoked", tone: "danger" },
  expired: { label: "Expired", tone: "muted" },
  not_required_exception: { label: "Not required", tone: "muted" },
  // §300.300(b)(2) — the LEA documented "reasonable efforts" to obtain
  // parental consent and the parent never responded. The plan may
  // proceed for initial-services consent only; the audit trail must
  // show the efforts. Distinct from refused (active no) and revoked
  // (was yes, now no).
  nonresponse_after_reasonable_effort: {
    label: "Nonresponse on file",
    tone: "warn",
  },
};

const FALLBACK_STATUS: ConsentStatusPresentation = {
  label: "Requested",
  tone: "warn",
};

export function consentStatusPresentation(
  status: string,
): ConsentStatusPresentation {
  return (
    (CONSENT_STATUS_PRESENTATION as Record<string, ConsentStatusPresentation>)[
      status
    ] ?? FALLBACK_STATUS
  );
}
