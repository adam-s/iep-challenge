/**
 * Shared types for the seed pipeline.
 *
 * The seed builds a fictional Texas district (Cedar Falls ISD) one module at
 * a time. Each module returns a slice of context that downstream modules
 * read from. Types here describe those slices so the modules can be wired
 * together without prop-drilling.
 */
import { createHash, randomUUID } from "node:crypto";

export const id = () => randomUUID();

/**
 * Deterministic UUID for entities whose IDs appear in URLs. Same input
 * always yields the same UUID, so reseeding doesn't invalidate open tabs
 * or bookmarks. Opt-in per call site — `id()` (random) stays the default
 * for entities not exposed in routes (audit rows, edges, measurements).
 *
 * Implementation: namespaced SHA-1 of `namespace + ":" + key`, formatted
 * as a v5 UUID per RFC 4122 (§4.3). Pure function, no external deps.
 *
 * Example:
 *   stableId("students", "Maya Hernández")  // → always the same UUID
 *   stableId("iep_versions", "Maya Hernández:v2:draft")
 */
export function stableId(namespace: string, key: string): string {
  const hash = createHash("sha1").update(`${namespace}:${key}`).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  // Version 5 (bits 12..15 of time_hi_and_version) and RFC 4122 variant
  // (bits 6..7 of clock_seq_hi_and_reserved).
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** Cedar Falls ISD — the fictional district. */
export const DISTRICT_SLUG = "cedar-falls-isd";
export const DISTRICT_NAME = "Cedar Falls Independent School District";
export const SCHOOL_YEAR = "2025-2026";

/** Today, plus a couple of canonical anchors we reuse downstream. */
export const TODAY = new Date();
export const daysAgo = (n: number) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return d;
};
export const daysFromNow = (n: number) => daysAgo(-n);
export const monthsAgo = (n: number) => {
  const d = new Date(TODAY);
  d.setMonth(d.getMonth() - n);
  return d;
};
export const yearsAgo = (n: number) => {
  const d = new Date(TODAY);
  d.setFullYear(d.getFullYear() - n);
  return d;
};

/**
 * Each school we seed. Cedar Falls is a 6-school district: two elementary,
 * two middle, two high. Bridgewater is the alternative campus where
 * IAES-placement students go.
 */
export type SchoolKey =
  | "maple_grove_es"
  | "pinecrest_es"
  | "northbrook_ms"
  | "westfield_ms"
  | "cedar_falls_hs"
  | "bridgewater_alt_hs";

export const SCHOOL_META: Record<
  SchoolKey,
  { name: string; gradeBand: [number, number]; type: "elementary" | "middle" | "high" | "alternative" }
> = {
  maple_grove_es: { name: "Maple Grove Elementary", gradeBand: [0, 5], type: "elementary" },
  pinecrest_es: { name: "Pinecrest Elementary", gradeBand: [0, 5], type: "elementary" },
  northbrook_ms: { name: "Northbrook Middle School", gradeBand: [6, 8], type: "middle" },
  westfield_ms: { name: "Westfield Middle School", gradeBand: [6, 8], type: "middle" },
  cedar_falls_hs: { name: "Cedar Falls High School", gradeBand: [9, 12], type: "high" },
  bridgewater_alt_hs: {
    name: "Bridgewater Alternative High School",
    gradeBand: [9, 12],
    type: "alternative",
  },
};

/**
 * The named-student scenarios baked into the seed. Each scenario is a story
 * that exercises a particular IEP issue — a teacher, parent, case manager,
 * or admin who demos the app should *find* the scenario without scrolling.
 *
 * Most students are happy-path (current IEP, services on track) so these
 * stand out. The mapping from scenario → JSX surface is described in
 * docs/design/navigation-journey-graph.md.
 */
export type ScenarioTag =
  // ── deadline / clock failures ────────────────────────────────────────
  | "annual_ard_overdue_long" // 4 months past 365 days
  | "annual_ard_overdue_recent" // 15 days past
  | "fiie_clock_red" // day 47 of 45 — hearing risk
  | "fiie_clock_amber" // day 44 of 45
  | "fiie_clock_warning" // day 38 of 45
  | "fiie_clock_info" // day 32 of 45
  | "triennial_due_soon" // reevaluation in 60 days
  | "pwn_drafted_undelivered" // PWN drafted 5-9 days ago, not sent
  | "consent_no_response" // consent requested 35 days ago
  // ── family-side friction ─────────────────────────────────────────────
  | "spanish_mandatory_no_translation" // Spanish-only family, English-only PWN
  | "foster_split_consent" // foster parent + bio parent disagree
  | "consent_refused_cessation" // parent refused, cessation PWN sent
  | "aged_in_adult_student" // turned 18 last month
  | "surrogate_pending" // parent location unknown
  | "divorced_parents_both_legal" // newly-separated household
  | "failed_ard_scheduling" // parent declined 3 times
  // ── implementation drift ─────────────────────────────────────────────
  | "high_support_count" // 10+ supports across 5 teachers
  | "services_under_delivered" // 30% delivered
  | "stale_goal_data" // no measurements >30 days on 4 goals
  | "implementer_no_acknowledge" // gen-ed teacher hasn't ack'd notices
  // ── discipline ───────────────────────────────────────────────────────
  | "removal_approaching" // cumulative day 8
  | "removal_threshold_breach" // day 12, MDR overdue
  | "iaes_drug_offense" // IAES placement, stay-put filed
  | "restraint_notice_overdue" // verbal given, written overdue
  | "mdr_no_manifestation_expelled" // historical: outcome led to expulsion
  // ── happy path (the majority) ────────────────────────────────────────
  | "healthy_current" // everything green
  | "section_504_only" // 504 plan, no IEP
  | "child_find_in_progress" // suspected disability, pre-eval
  | "graduating_senior" // senior with transition plan
  | "kindergarten_initial"; // K student with initial FIE complete

/**
 * A staff role. We collapse the schema's 11-value roleTypeEnum down to the
 * ones we actually seed; gen_ed_teacher and case_manager are the common ones.
 */
export type StaffRoleSeed =
  | "gen_ed_teacher"
  | "special_ed_teacher"
  | "case_manager"
  | "related_service_provider"
  | "administrator"
  | "evaluator"
  | "transition_designee"
  | "interpreter";

export interface StaffSeed {
  key: string;
  id: string;
  displayName: string;
  email: string;
  role: StaffRoleSeed;
  /** Discipline / specialty for related-service providers and evaluators. */
  discipline?: "slp" | "ot" | "pt" | "bcba" | "lssp" | "diagnostician" | "counselor";
  /** Primary school assignment. District-level staff use "district". */
  homeSchool: SchoolKey | "district";
  /** When this role started (defaults to start of school year). */
  startAt?: Date;
  preferredLanguage?: "en" | "es" | "vi";
  phone?: string;
}

export interface GuardianSeed {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  preferredLanguage: "en" | "es" | "vi";
  /** ADR-0007 party type — qualifies the IS_LEGAL_PARTY_FOR edge. */
  partyType:
    | "biological_parent"
    | "adoptive_parent"
    | "foster_parent"
    | "guardian"
    | "person_acting_in_place_of_parent"
    | "surrogate_parent"
    | "self_adult_student";
}

export interface FamilySeed {
  /** One family is the consenting unit for one student. Multiple FamilySeeds
   * for the same studentId model multi-parent households (e.g., divorced). */
  studentId: string;
  guardian: GuardianSeed;
  /** When the legal-party edge took effect. Surrogate appointments and
   * foster placements have recent dates; bio parents go back to birth. */
  legalPartySince: Date;
  /** Optional end — for previous foster placements, biological parents who
   * lost rights, etc. */
  legalPartyEndedAt?: Date;
  /** Notes on this family relationship (rendered into edge metadata for the
   * admin/audit views). */
  notes?: string;
}

export type EligibilityType =
  | "idea"
  | "section_504"
  | "section_504_dual_with_idea"
  | "child_find_in_progress";

export interface StudentSeed {
  id: string;
  legalName: string;
  preferredName: string;
  /** Date of birth — used to age the aged-in adult student correctly. */
  dob: Date;
  gradeLevel: string; // "K", "1", ..., "12"
  homeSchool: SchoolKey;
  eligibility: EligibilityType;
  /** Primary disability label (IDEA category or 504 basis). Used in
   * eligibility breakdowns + plain-language labels. */
  primaryDisability:
    | "specific_learning_disability"
    | "speech_or_language_impairment"
    | "other_health_impairment"
    | "autism"
    | "emotional_disturbance"
    | "intellectual_disability"
    | "multiple_disabilities"
    | "visual_impairment"
    | "hearing_impairment"
    | "orthopedic_impairment"
    | "traumatic_brain_injury"
    | "developmental_delay"
    | "504_adhd"
    | "504_anxiety"
    | "504_chronic_medical"
    | null;
  primaryLanguage: "en" | "es" | "vi";
  scenario: ScenarioTag;
  /** Case manager's staff key. */
  caseManagerKey?: string;
  suspectedDisabilityFlag?: boolean;
}
