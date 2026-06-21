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
  "GUARDIAN_OF",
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
  "teacher",
  "case_manager",
  "specialist",
  "administrator",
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

// Texas-specific ARD subtype — drives quorum + workflow per 19 TAC §89.1050.
// Distinct from meetingType (federal-shaped) so we don't trip over the
// existing meeting_type values while adding ARD-specific gates.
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

// Per-attendee agreement posture at recording. OBL-038.
export const ardAgreementEnum = pgEnum("ard_agreement", [
  "agreed",
  "agreed_with_exceptions",
  "disagreed",
  "abstained",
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
