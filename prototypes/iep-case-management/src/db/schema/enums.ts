import { pgEnum } from "drizzle-orm/pg-core";

export const nodeKindEnum = pgEnum("node_kind", [
  "person",
  "student",
  "org_unit",
  "section",
  "student_group",
  "iep_version",
  "goal",
  "support",
  "service_plan",
  "task",
  "evidence",
  "communication_thread",
  "consent_record",
  "meeting",
]);

export const edgePredicateEnum = pgEnum("edge_predicate", [
  "HAS_ROLE",
  "SCOPED_TO",
  "IS_LEGAL_PARTY_FOR",
  "TEACHES",
  "ENROLLED_IN",
  "MEMBER_OF",
  "PROVIDES_SERVICE_TO",
  "CASE_MANAGES",
  "HAS_ACTIVE_IEP",
  "CONTAINS",
  "RESPONSIBLE_FOR",
  "MUST_BE_INFORMED_OF",
  "OWNS",
  "ESCALATES_TO",
  "PROVES_NOTICE_FOR",
  "EVIDENCES",
  "ABOUT",
  "AUTHORIZES",
  "LIMITS",
  "MAY_VIEW",
  "MAY_MESSAGE_ABOUT",
  "MAY_RETRIEVE",
]);

export const scopeKindEnum = pgEnum("scope_kind", [
  "district",
  "school",
  "section",
  "group",
  "student",
  "iep_version",
]);

export const sourceBasisEnum = pgEnum("source_basis", [
  "sis",
  "iep",
  "manual",
  "policy",
  "consent",
  "derived",
]);

export const roleTypeEnum = pgEnum("role_type", [
  "gen_ed_teacher",
  "special_ed_teacher",
  "case_manager",
  "related_service_provider",
  "administrator",
  "evaluator",
  "transition_designee",
  "interpreter",
  "advocate",
  "parent",
  "auditor",
]);

export const orgUnitTypeEnum = pgEnum("org_unit_type", [
  "district",
  "school",
  "department",
  "program",
  "service_team",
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

export const supportTypeEnum = pgEnum("support_type", [
  "accommodation",
  "supplementary_aid",
  "modification",
  "support_for_school_personnel",
  "assistive_technology",
]);

export const serviceTypeEnum = pgEnum("service_type", [
  "special_education",
  "speech_language",
  "occupational_therapy",
  "physical_therapy",
  "counseling",
  "behavioral_support",
  "other_related_service",
]);

export const responsiblePartyKindEnum = pgEnum("responsible_party_kind", [
  "person",
  "role",
  "team",
]);

export const noticeChannelEnum = pgEnum("notice_channel", [
  "email",
  "in_app",
  "portal",
  "sms",
  "paper",
]);

export const noticeStatusEnum = pgEnum("notice_status", [
  "pending",
  "delivered",
  "acknowledged",
  "failed",
]);

export const sessionStatusEnum = pgEnum("session_status", [
  "scheduled",
  "delivered",
  "missed",
  "modified",
  "cancelled",
]);

export const taskTypeEnum = pgEnum("task_type", [
  "review_iep",
  "deliver_service",
  "log_evidence",
  "respond_to_parent",
  "annual_review",
  "compliance_followup",
  "other",
]);

export const taskStatusEnum = pgEnum("task_status", [
  "open",
  "in_progress",
  "blocked",
  "done",
  "cancelled",
]);

export const consentTypeEnum = pgEnum("consent_type", [
  "initial_evaluation",
  "initial_services",
  "reevaluation",
  "amendment_without_meeting",
  "meeting_participation",
  "records_release",
  "outside_agency_participation",
]);

export const consentStatusEnum = pgEnum("consent_status", [
  "requested",
  "received",
  "refused",
  "revoked",
  "expired",
  "not_required_exception",
  "nonresponse_after_reasonable_effort",
]);

export const privacyTierEnum = pgEnum("privacy_tier", [
  "policy_public",
  "district_internal",
  "student_restricted",
  "family_visible",
]);

export const meetingTypeEnum = pgEnum("meeting_type", [
  "initial",
  "annual_review",
  "amendment",
  "reevaluation",
  "placement",
  "transition",
]);

export const personStatusEnum = pgEnum("person_status", [
  "active",
  "inactive",
  "suspended",
]);

export const consentingPartyKindEnum = pgEnum("consenting_party_kind", [
  "parent",
  "guardian",
  "self_student",
  "agency",
]);

export const lessonDemandKindEnum = pgEnum("lesson_demand_kind", [
  "text_heavy",
  "multi_step",
  "novel_content",
  "fast_paced",
  "group_work",
  "fine_motor",
  "sustained_attention",
  "abstract_reasoning",
  "oral_response",
  "written_response",
]);

export const lessonAssessmentTypeEnum = pgEnum("lesson_assessment_type", [
  "none",
  "formative",
  "summative",
]);

export const supportDeliveryStateEnum = pgEnum("support_delivery_state", [
  "delivered",
  "modified",
  "not_applicable",
  "blocked",
  "not_yet",
]);

export const outcomeRubricEnum = pgEnum("outcome_rubric", [
  "independent",
  "with_prompt",
  "with_support",
  "not_yet",
]);

// ADR-0006: eligibility-type discriminator on students
export const eligibilityTypeEnum = pgEnum("eligibility_type", [
  "idea",
  "section_504",
  "section_504_dual_with_idea",
  "child_find_in_progress",
]);

// ADR-0003: ARD meeting subtype discriminator (replaces meetingTypeEnum semantically)
export const meetingSubtypeEnum = pgEnum("meeting_subtype", [
  "initial_post_fie",
  "annual",
  "amendment_without_meeting",
  "manifestation_determination",
  "reevaluation",
  "transition",
  "dismissal_exit",
  "interim_revision",
]);

// ADR-0007: legal-party type qualifier on IS_LEGAL_PARTY_FOR edges
export const partyTypeEnum = pgEnum("party_type", [
  "biological_parent",
  "adoptive_parent",
  "foster_parent",
  "guardian",
  "person_acting_in_place_of_parent",
  "surrogate_parent",
  "self_adult_student",
]);

// ADR-0007: trigger conditions for surrogate-parent appointment (§300.519)
export const surrogateTriggerEnum = pgEnum("surrogate_trigger", [
  "no_parent_identifiable",
  "parent_not_locatable",
  "ward_of_state",
  "unaccompanied_homeless_youth",
]);

// R5: prompt-level for functional/behavioral goals
export const promptLevelEnum = pgEnum("prompt_level", [
  "independent",
  "verbal_prompt",
  "gestural_prompt",
  "model_prompt",
  "physical_prompt",
]);

// ADR-0004: PWN trigger event types per 34 CFR §300.503(a)
export const pwnTriggerEnum = pgEnum("pwn_trigger", [
  "propose_initiate",
  "propose_change",
  "refuse_initiate",
  "refuse_change",
]);

// ADR-0004: PWN trigger scope per §300.503(a)
export const pwnScopeEnum = pgEnum("pwn_scope", [
  "identification",
  "evaluation",
  "placement",
  "fape_provision",
]);

// ADR-0004: PWN delivery state
export const pwnStatusEnum = pgEnum("pwn_status", [
  "drafted",
  "delivered",
  "acknowledged",
  "unacknowledged_after_window",
]);

// ADR-0005: discipline incident reason category (high-level taxonomy)
export const disciplineReasonEnum = pgEnum("discipline_reason", [
  "behavioral_infraction",
  "weapon",
  "drugs",
  "serious_bodily_injury",
  "code_of_conduct_violation",
  "other",
]);

// ADR-0005: manifestation determination outcome per 34 CFR §300.530(e)
export const manifestationOutcomeEnum = pgEnum("manifestation_outcome", [
  "yes_manifestation",
  "no_manifestation",
  "pending",
]);

// ADR-0005: IAES special-circumstances trigger per §300.530(g)
export const iaesSpecialCircumstanceEnum = pgEnum("iaes_special_circumstance", [
  "weapon",
  "drugs",
  "serious_bodily_injury",
]);

// ADR-0005: discipline placement state machine
export const disciplinePlacementStateEnum = pgEnum("discipline_placement_state", [
  "regular_placement",
  "removed_short_term",
  "tracking_with_services",
  "iaes_placement",
  "stay_put_in_iaes",
  "returned_to_placement",
  "alternative_setting",
]);

// ADR-0006: evaluation report type
export const evaluationTypeEnum = pgEnum("evaluation_type", [
  "initial_fie",
  "reevaluation",
  "section_504_evaluation",
]);

// ADR-0006: evaluation report state
export const evaluationStateEnum = pgEnum("evaluation_state", [
  "consent_pending",
  "in_progress",
  "report_drafted",
  "report_finalized",
  "eligibility_determined",
]);

// ADR-0008: records request workflow state per §300.613
export const recordsRequestStatusEnum = pgEnum("records_request_status", [
  "received",
  "producing",
  "delivered",
  "explanation_provided",
  "closed",
]);

// Progress-report state machine (quarterly per OBL-009 / 34 CFR §300.320(a)(3))
export const progressReportStatusEnum = pgEnum("progress_report_status", [
  "draft",
  "finalized",
  "delivered",
]);

// Goal-status decision per behavioral-health treatment-plan-review convention.
export const progressReportEntryStatusEnum = pgEnum(
  "progress_report_entry_status",
  ["met", "continued", "modified", "discontinued"],
);

// ADR-0008: disclosure type per FERPA §99.32
export const disclosureTypeEnum = pgEnum("disclosure_type", [
  "school_official_with_legitimate_interest", // §99.32(d) exempt from recordation
  "parent_or_eligible_student",                // §99.32(d) exempt
  "with_written_consent",                       // §99.32(d) exempt
  "directory_information",                      // §99.32(d) exempt
  "outside_audit_or_evaluation",                // §99.31(a)(3) recorded
  "outside_research",                           // §99.31(a)(6) recorded
  "subpoena_or_court_order",                    // §99.31(a)(9) recorded
  "health_safety_emergency",                    // §99.31(a)(10) recorded
  "transfer_to_another_school",                 // §99.31(a)(2) recorded
  "state_or_local_authority",                   // §99.31(a)(5) recorded
  "other_outside_party",
]);
