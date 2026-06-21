// Enums for iep-assessment.
//
// The first block (personStatusEnum, iepStatusEnum, approvalStateEnum,
// roleTypeEnum, scopeKindEnum, sourceBasisEnum, responsiblePartyKindEnum)
// is copied verbatim from prototypes/iep-rights-graph/src/db/schema/enums.ts so
// the future merge of the two apps collapses to a single canonical enum
// per concept rather than reconciling divergent vocabularies.
//
// The second block (measurementTypeEnum, promptLevelEnum, goalDomainEnum)
// is specific to this app — it codifies the data-capture contract behind
// the 4-tap interaction-log surface (see docs/deep-research/assessment/
// assessment-tools.md and the alignment table in
// .claude/plans/we-are-going-to-cheerful-island-agent-af9cd1b992baaaf0f.md).

import { pgEnum } from "drizzle-orm/pg-core";

// --- mirror of iep-rights-graph (do not diverge without coordinating the merge) ---

export const personStatusEnum = pgEnum("person_status", [
  "active",
  "inactive",
  "suspended",
]);

export const iepStatusEnum = pgEnum("iep_status", [
  "draft",
  "active",
  "superseded",
  "archived",
]);

export const approvalStateEnum = pgEnum("approval_state", [
  "draft",
  "in_review",
  "approved",
  "effective",
  "superseded",
  "archived",
]);

export const responsiblePartyKindEnum = pgEnum("responsible_party_kind", [
  "person",
  "role",
  "team",
]);

// supportTypeEnum: classifies a support_obligations row. Copied verbatim from
// prototypes/iep-rights-graph/src/db/schema/enums.ts (do not diverge without
// coordinating the merge). IDEA §300.320(a)(4) carries these as the IEP's
// "statement of the special education and related services and supplementary
// aids and services."
//   accommodation                 — change to *how* the student accesses
//                                   instruction without changing what is
//                                   measured (extended time, large print).
//   supplementary_aid             — aid/service to enable participation in
//                                   the LRE (e.g. preferential seating, AAC).
//   modification                  — change to *what* is taught or measured
//                                   (alternate standards, reduced workload).
//   support_for_school_personnel  — coaching/training so staff can implement
//                                   the IEP (e.g. paraprofessional training).
//   assistive_technology          — devices and services per §300.5/§300.6
//                                   (AT considered at every IEP per §300.324).
export const supportTypeEnum = pgEnum("support_type", [
  "accommodation",
  "supplementary_aid",
  "modification",
  "support_for_school_personnel",
  "assistive_technology",
]);

// --- assessment-specific (this app's contract) ---

// measurementTypeEnum: 1:1 with Texas SPED Support's published Feb 2025
// recording-method library. Each value corresponds to a Texas form:
//   trial / percent → data-collection-trial-by-trial-recording.pdf
//   frequency       → data-collection-frequency-recording.pdf
//   duration        → data-collection-duration-recording.pdf
//   interval        → data-collection-interval-recording.pdf (MTS / WI / PI)
//   rate            → derived from frequency + length-of-observation
//   rubric          → task-analysis-form.docx + sample grading rubric
// https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection
//
// IRIS Center IEP01 p.9: progress monitoring requires "objective numerical
// data — anecdotal data and other subjective procedures are not appropriate."
// https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p09/
export const measurementTypeEnum = pgEnum("measurement_type", [
  "trial",
  "percent",
  "frequency",
  "duration",
  "rate",
  "rubric",
  "interval",
]);

// promptLevelEnum: 6-value least-to-most prompt hierarchy.
// Concept aligned with two Texas vocabularies:
//   - Task Analysis form's 5-letter support code (I/V/G/M/P; no partial/full split):
//     https://spedsupport.tea.texas.gov/sites/default/files/2024-12/task-analysis-form.docx
//   - Hierarchy of Cueing and Prompting (two tiers — cueing and prompting;
//     this enum collapses the full Texas list into our 6 buckets):
//     https://spedsupport.tea.texas.gov/sites/default/files/2023-10/Hierarchy-of-Cueing-and-Prompting.pdf
// We keep our 6-value internal enum (more structured than Texas's 5-letter
// scale, less granular than the longer Hierarchy). texas-export.ts owns
// the lossy mapping to Texas's 5-letter Support Code.
export const promptLevelEnum = pgEnum("prompt_level", [
  "independent",
  "verbal",
  "gestural",
  "model",
  "partial_physical",
  "full_physical",
]);

// goalDomainEnum: domain of the IEP goal a captured interaction is logged
// against. Drives UI branching (e.g., the ABC drawer only shows when
// domain === 'behavior') and the providerId column-label switch in texas-export.
//
// Caveat: the `sel` value cites CASEL only weakly — the CASEL Compendium is
// a meta-list of measures, not a field source. If a real `sel` measurement
// citation is needed later, name a specific instrument (DESSA / SSIS-SEL).
// https://casel.org/state-resource-center/assessment-tools/
//
// Texas Q&A IEP Goals (Feb 2025) classifies goals as academic / functional /
// postsecondary; our 7-domain enum is finer-grained and stays as the canonical
// (Texas's 3-way classification can be derived: academic→academic; behavior/
// communication/motor/sel/adaptive→functional; transition→postsecondary).
// https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf
export const goalDomainEnum = pgEnum("goal_domain", [
  "academic",
  "behavior",
  "communication",
  "motor",
  "sel",
  "adaptive",
  "transition",
]);

// eligibilityCategoryEnum: Texas's 14 verbatim eligibility-condition labels
// (diverges from federal in two named ways: "Deaf or Hard of Hearing" instead
// of "Auditory Impairment"; "Emotional Disability" instead of "Emotional
// Disturbance"). "Noncategorical Early Childhood" is being phased out by
// 2025-26 per the Texas Disability Condition Eligibility Definitions resource.
// https://spedsupport.tea.texas.gov/resource-library/administrator-toolkit-sped-and-intervention-101/disability-condition-eligibility-definitions
export const eligibilityCategoryEnum = pgEnum("eligibility_category", [
  "autism",
  "deaf_blindness",
  "deaf_or_hard_of_hearing",
  "emotional_disability",
  "intellectual_disability",
  "multiple_disabilities",
  "orthopedic_impairment",
  "other_health_impairment",
  "specific_learning_disability",
  "speech_impairment",
  "traumatic_brain_injury",
  "visual_impairment",
  "developmental_delay",
  "noncategorical_early_childhood",
]);
