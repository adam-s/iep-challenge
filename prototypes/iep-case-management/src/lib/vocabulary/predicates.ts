/**
 * Vocabulary translation — schema → human.
 *
 * The schema's enum values and edge predicates exist to make queries precise;
 * they are not what a user thinks. This module maps every backend symbol to
 * a user-facing phrase so JSX never renders a raw enum.
 *
 * Surfaces import the translators here. The only place raw schema vocabulary
 * is allowed in the UI is an explicit "View raw" affordance for admins and
 * auditors — see ViewRaw in src/components/design (TBD if needed).
 */

import type { Status } from "@/lib/design/tokens";

// ─────────────────────────────────────────────────────────────────────────────
// Edge predicates — used in graph traversal and in human sentences alike.
// "Ms. Rivera MUST_BE_INFORMED_OF Ana's IEP" reads as
// "Ms. Rivera needs to acknowledge Ana's IEP".
// ─────────────────────────────────────────────────────────────────────────────

export type EdgePredicate =
  | "HAS_ROLE"
  | "SCOPED_TO"
  | "IS_LEGAL_PARTY_FOR"
  | "TEACHES"
  | "ENROLLED_IN"
  | "MEMBER_OF"
  | "PROVIDES_SERVICE_TO"
  | "CASE_MANAGES"
  | "HAS_ACTIVE_IEP"
  | "CONTAINS"
  | "RESPONSIBLE_FOR"
  | "MUST_BE_INFORMED_OF"
  | "OWNS"
  | "ESCALATES_TO"
  | "PROVES_NOTICE_FOR"
  | "EVIDENCES"
  | "ABOUT"
  | "AUTHORIZES"
  | "LIMITS"
  | "MAY_VIEW"
  | "MAY_MESSAGE_ABOUT"
  | "MAY_RETRIEVE";

/**
 * Subject-first verb phrasing. Used when constructing sentences:
 *   "{subject} {verbForPredicate(p)} {object}"
 */
export function verbForPredicate(p: EdgePredicate): string {
  switch (p) {
    case "HAS_ROLE":
      return "serves as";
    case "SCOPED_TO":
      return "works at";
    case "IS_LEGAL_PARTY_FOR":
      return "holds decision-making rights for";
    case "TEACHES":
      return "teaches";
    case "ENROLLED_IN":
      return "is enrolled in";
    case "MEMBER_OF":
      return "is a member of";
    case "PROVIDES_SERVICE_TO":
      return "provides services to";
    case "CASE_MANAGES":
      return "case-manages";
    case "HAS_ACTIVE_IEP":
      return "has an active IEP";
    case "CONTAINS":
      return "includes";
    case "RESPONSIBLE_FOR":
      return "owns delivery of";
    case "MUST_BE_INFORMED_OF":
      return "needs to acknowledge";
    case "OWNS":
      return "owns";
    case "ESCALATES_TO":
      return "escalates to";
    case "PROVES_NOTICE_FOR":
      return "documents notice for";
    case "EVIDENCES":
      return "provides evidence for";
    case "ABOUT":
      return "is about";
    case "AUTHORIZES":
      return "authorizes";
    case "LIMITS":
      return "restricts";
    case "MAY_VIEW":
      return "may view";
    case "MAY_MESSAGE_ABOUT":
      return "may message about";
    case "MAY_RETRIEVE":
      return "may retrieve records for";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Node kinds — what the thing is, in a noun the user thinks in.
// ─────────────────────────────────────────────────────────────────────────────

export type NodeKind =
  | "person"
  | "student"
  | "org_unit"
  | "section"
  | "student_group"
  | "iep_version"
  | "goal"
  | "support"
  | "service_plan"
  | "task"
  | "evidence"
  | "communication_thread"
  | "consent_record"
  | "meeting";

export function nounForNodeKind(k: NodeKind, opts?: { plural?: boolean }): string {
  const plural = opts?.plural ?? false;
  switch (k) {
    case "person":
      return plural ? "people" : "person";
    case "student":
      return plural ? "students" : "student";
    case "org_unit":
      return plural ? "schools" : "school";
    case "section":
      return plural ? "classes" : "class";
    case "student_group":
      return plural ? "groups" : "group";
    case "iep_version":
      return plural ? "IEP versions" : "IEP version";
    case "goal":
      return plural ? "goals" : "goal";
    case "support":
      return plural ? "accommodations" : "accommodation";
    case "service_plan":
      return plural ? "service plans" : "service plan";
    case "task":
      return plural ? "tasks" : "task";
    case "evidence":
      return plural ? "evidence items" : "evidence";
    case "communication_thread":
      return plural ? "messages" : "message thread";
    case "consent_record":
      return plural ? "consent decisions" : "consent decision";
    case "meeting":
      return plural ? "meetings" : "meeting";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Status enums — every backend status maps to (label, band).
// ─────────────────────────────────────────────────────────────────────────────

export interface StatusDescriptor {
  label: string;
  band: Status;
}

const PWN_STATUS: Record<string, StatusDescriptor> = {
  drafted: { label: "Awaiting signature", band: "warning" },
  delivered: { label: "Delivered", band: "info" },
  acknowledged: { label: "Acknowledged", band: "ok" },
  voided: { label: "Voided", band: "neutral" },
};

const CONSENT_STATUS: Record<string, StatusDescriptor> = {
  requested: { label: "Waiting on parent", band: "warning" },
  granted: { label: "Consent given", band: "ok" },
  refused: { label: "Refused", band: "neutral" },
  revoked: { label: "Revoked", band: "overdue" },
  pending_decision: { label: "Pending decision", band: "info" },
};

const SESSION_STATUS: Record<string, StatusDescriptor> = {
  scheduled: { label: "Scheduled", band: "info" },
  delivered: { label: "Delivered", band: "ok" },
  missed: { label: "Missed", band: "overdue" },
  cancelled: { label: "Cancelled", band: "neutral" },
};

const NOTICE_STATUS: Record<string, StatusDescriptor> = {
  drafted: { label: "Drafted", band: "info" },
  delivered: { label: "Delivered, not acknowledged", band: "warning" },
  acknowledged: { label: "Acknowledged", band: "ok" },
  bounced: { label: "Couldn't reach recipient", band: "overdue" },
};

const TASK_STATUS: Record<string, StatusDescriptor> = {
  open: { label: "Open", band: "info" },
  in_progress: { label: "In progress", band: "info" },
  done: { label: "Done", band: "ok" },
  blocked: { label: "Blocked", band: "overdue" },
  cancelled: { label: "Cancelled", band: "neutral" },
};

const IEP_STATUS: Record<string, StatusDescriptor> = {
  draft: { label: "Draft", band: "info" },
  active: { label: "Current", band: "ok" },
  proposed: { label: "Proposed", band: "warning" },
  archived: { label: "Archived", band: "neutral" },
  superseded: { label: "Superseded", band: "neutral" },
};

const MANIFESTATION_OUTCOME: Record<string, StatusDescriptor> = {
  pending: { label: "Awaiting team review", band: "warning" },
  manifestation_yes: {
    label: "Linked to the student's disability",
    band: "info",
  },
  manifestation_no: {
    label: "Not linked to the student's disability",
    band: "info",
  },
};

const EVALUATION_STATE: Record<string, StatusDescriptor> = {
  consent_pending: { label: "Consent pending", band: "info" },
  in_progress: { label: "In progress", band: "info" },
  report_drafted: { label: "Report drafted", band: "warning" },
  finalized: { label: "Finalized", band: "ok" },
  cancelled: { label: "Cancelled", band: "neutral" },
};

const STATUS_DOMAINS = {
  pwn: PWN_STATUS,
  consent: CONSENT_STATUS,
  session: SESSION_STATUS,
  notice: NOTICE_STATUS,
  task: TASK_STATUS,
  iep: IEP_STATUS,
  manifestation: MANIFESTATION_OUTCOME,
  evaluation: EVALUATION_STATE,
} as const;

export type StatusDomain = keyof typeof STATUS_DOMAINS;

/**
 * Translate a raw enum value into (label, band). Falls back to a neutral
 * descriptor with the raw value humanized — never throws.
 */
export function describeStatus(
  domain: StatusDomain,
  value: string | null | undefined,
): StatusDescriptor {
  if (!value) return { label: "—", band: "neutral" };
  const table = STATUS_DOMAINS[domain];
  return (
    table[value] ?? {
      label: humanizeSnake(value),
      band: "neutral",
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Eligibility types — federal disability categories spelled out.
// ─────────────────────────────────────────────────────────────────────────────

const ELIGIBILITY_LABEL: Record<string, string> = {
  specific_learning_disability: "Specific learning disability",
  speech_language_impairment: "Speech / language impairment",
  intellectual_disability: "Intellectual disability",
  autism: "Autism",
  emotional_disturbance: "Emotional disturbance",
  other_health_impairment: "Other health impairment",
  multiple_disabilities: "Multiple disabilities",
  orthopedic_impairment: "Orthopedic impairment",
  visual_impairment: "Visual impairment",
  hearing_impairment: "Hearing impairment",
  deaf_blindness: "Deaf-blindness",
  traumatic_brain_injury: "Traumatic brain injury",
  developmental_delay: "Developmental delay",
  child_find_in_progress: "Child Find in progress",
};

/**
 * Family-facing eligibility labels. Where the staff term is federal-program
 * jargon ("Child Find"), the family rendering uses plain English. All other
 * categories keep their canonical names since they're the names families
 * read in evaluation reports.
 */
const ELIGIBILITY_LABEL_FAMILY: Record<string, string> = {
  ...ELIGIBILITY_LABEL,
  child_find_in_progress: "Evaluation in progress",
};

export type LabelAudience = "staff" | "family";

export function labelForEligibility(
  value: string,
  opts?: { audience?: LabelAudience },
): string {
  const audience = opts?.audience ?? "staff";
  const table =
    audience === "family" ? ELIGIBILITY_LABEL_FAMILY : ELIGIBILITY_LABEL;
  return table[value] ?? humanizeSnake(value);
}

// ─────────────────────────────────────────────────────────────────────────────
// Roles — case_manager → "Case manager"
// ─────────────────────────────────────────────────────────────────────────────

const ROLE_LABEL: Record<string, string> = {
  case_manager: "Case manager",
  special_ed_teacher: "Special-education teacher",
  gen_ed_teacher: "General-education teacher",
  related_service_provider: "Related-service provider",
  administrator: "Administrator",
  evaluator: "Evaluator",
  family: "Family member",
  parent_guardian: "Parent / guardian",
  surrogate_parent: "Surrogate parent",
  adult_student: "Adult student",
};

export function labelForRole(value: string): string {
  return ROLE_LABEL[value] ?? humanizeSnake(value);
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

export function humanizeSnake(s: string): string {
  return s
    .replace(/_/g, " ")
    .replace(/\bid\b/gi, "ID")
    .replace(/^\w/, (c) => c.toUpperCase());
}
