CREATE EXTENSION IF NOT EXISTS "vector";--> statement-breakpoint
CREATE TYPE "public"."approval_state" AS ENUM('draft', 'in_review', 'approved', 'effective', 'superseded', 'archived');--> statement-breakpoint
CREATE TYPE "public"."consent_status" AS ENUM('requested', 'received', 'refused', 'revoked', 'expired', 'not_required_exception', 'nonresponse_after_reasonable_effort');--> statement-breakpoint
CREATE TYPE "public"."consent_type" AS ENUM('initial_evaluation', 'initial_services', 'reevaluation', 'amendment_without_meeting', 'meeting_participation', 'records_release', 'outside_agency_participation');--> statement-breakpoint
CREATE TYPE "public"."consenting_party_kind" AS ENUM('parent', 'guardian', 'self_student', 'agency');--> statement-breakpoint
CREATE TYPE "public"."edge_predicate" AS ENUM('HAS_ROLE', 'SCOPED_TO', 'GUARDIAN_OF', 'TEACHES', 'ENROLLED_IN', 'MEMBER_OF', 'PROVIDES_SERVICE_TO', 'CASE_MANAGES', 'HAS_ACTIVE_IEP', 'CONTAINS', 'RESPONSIBLE_FOR', 'MUST_BE_INFORMED_OF', 'OWNS', 'ESCALATES_TO', 'PROVES_NOTICE_FOR', 'EVIDENCES', 'ABOUT', 'AUTHORIZES', 'LIMITS', 'MAY_VIEW', 'MAY_MESSAGE_ABOUT', 'MAY_RETRIEVE');--> statement-breakpoint
CREATE TYPE "public"."iep_status" AS ENUM('draft', 'active', 'superseded', 'archived');--> statement-breakpoint
CREATE TYPE "public"."meeting_type" AS ENUM('initial', 'annual_review', 'amendment', 'reevaluation', 'placement', 'transition');--> statement-breakpoint
CREATE TYPE "public"."node_kind" AS ENUM('person', 'student', 'org_unit', 'section', 'student_group', 'iep_version', 'goal', 'support', 'service_plan', 'task', 'evidence', 'communication_thread', 'consent_record', 'meeting');--> statement-breakpoint
CREATE TYPE "public"."notice_channel" AS ENUM('email', 'in_app', 'portal', 'sms', 'paper');--> statement-breakpoint
CREATE TYPE "public"."notice_status" AS ENUM('pending', 'delivered', 'acknowledged', 'failed');--> statement-breakpoint
CREATE TYPE "public"."org_unit_type" AS ENUM('district', 'school', 'department', 'program', 'service_team');--> statement-breakpoint
CREATE TYPE "public"."person_status" AS ENUM('active', 'inactive', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."privacy_tier" AS ENUM('policy_public', 'district_internal', 'student_restricted', 'family_visible');--> statement-breakpoint
CREATE TYPE "public"."responsible_party_kind" AS ENUM('person', 'role', 'team');--> statement-breakpoint
CREATE TYPE "public"."role_type" AS ENUM('teacher', 'case_manager', 'specialist', 'administrator', 'interpreter', 'advocate', 'parent', 'auditor');--> statement-breakpoint
CREATE TYPE "public"."scope_kind" AS ENUM('district', 'school', 'section', 'group', 'student', 'iep_version');--> statement-breakpoint
CREATE TYPE "public"."service_type" AS ENUM('special_education', 'speech_language', 'occupational_therapy', 'physical_therapy', 'counseling', 'behavioral_support', 'other_related_service');--> statement-breakpoint
CREATE TYPE "public"."session_status" AS ENUM('scheduled', 'delivered', 'missed', 'modified', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."source_basis" AS ENUM('sis', 'iep', 'manual', 'policy', 'consent', 'derived');--> statement-breakpoint
CREATE TYPE "public"."support_type" AS ENUM('accommodation', 'supplementary_aid', 'modification', 'support_for_school_personnel', 'assistive_technology');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('open', 'in_progress', 'blocked', 'done', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."task_type" AS ENUM('review_iep', 'deliver_service', 'log_evidence', 'respond_to_parent', 'annual_review', 'compliance_followup', 'other');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"actor_person_id" uuid,
	"action" text NOT NULL,
	"resource_kind" "node_kind" NOT NULL,
	"resource_id" uuid NOT NULL,
	"before_hash" text,
	"after_hash" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"request_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "domain_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"aggregate_kind" "node_kind" NOT NULL,
	"aggregate_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"outbox_status" text DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "communication_threads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"subject" text NOT NULL,
	"topic" text,
	"created_by" uuid,
	"privacy_tier" "privacy_tier" DEFAULT 'student_restricted' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consent_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"consenting_party_person_id" uuid,
	"consenting_party_kind" "consenting_party_kind" NOT NULL,
	"consent_type" "consent_type" NOT NULL,
	"legal_basis" text,
	"status" "consent_status" DEFAULT 'requested' NOT NULL,
	"requested_at" timestamp with time zone,
	"effective_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"document_ref" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"thread_id" uuid NOT NULL,
	"sender_person_id" uuid NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"channel" "notice_channel" DEFAULT 'in_app' NOT NULL,
	"body" text NOT NULL,
	"delivery_status" text DEFAULT 'pending' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "effective_access" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"resource_kind" "node_kind" NOT NULL,
	"resource_id" uuid NOT NULL,
	"can_read" boolean DEFAULT false NOT NULL,
	"can_write" boolean DEFAULT false NOT NULL,
	"derived_from" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "graph_edges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"predicate" "edge_predicate" NOT NULL,
	"subject_kind" "node_kind" NOT NULL,
	"subject_id" uuid NOT NULL,
	"object_kind" "node_kind" NOT NULL,
	"object_id" uuid NOT NULL,
	"scope_kind" "scope_kind",
	"scope_id" uuid,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"derived" boolean DEFAULT false NOT NULL,
	"source_basis" "source_basis" DEFAULT 'manual' NOT NULL,
	"source_ref" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "group_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "org_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"type" "org_unit_type" NOT NULL,
	"name" text NOT NULL,
	"parent_org_unit_id" uuid,
	"school_year" text,
	"active" text DEFAULT 'true' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "persons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"legal_name" text,
	"email" text,
	"phone" text,
	"preferred_language" text DEFAULT 'en' NOT NULL,
	"status" "person_status" DEFAULT 'active' NOT NULL,
	"external_ids" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"role_type" "role_type" NOT NULL,
	"scope_kind" "scope_kind" NOT NULL,
	"scope_id" uuid,
	"is_primary" text DEFAULT 'false' NOT NULL,
	"source_basis" "source_basis" DEFAULT 'sis' NOT NULL,
	"start_at" timestamp with time zone DEFAULT now() NOT NULL,
	"end_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "section_enrollments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"org_unit_id" uuid NOT NULL,
	"course_code" text NOT NULL,
	"title" text NOT NULL,
	"term" text,
	"schedule_block" text,
	"teacher_of_record_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"group_type" text NOT NULL,
	"name" text NOT NULL,
	"org_unit_id" uuid,
	"owner_person_id" uuid,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "student_guardians" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"relationship" text NOT NULL,
	"legal_basis" text,
	"start_at" timestamp with time zone DEFAULT now() NOT NULL,
	"end_at" timestamp with time zone,
	"restrictions" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"legal_name" text NOT NULL,
	"preferred_name" text,
	"dob" date,
	"primary_school_id" uuid,
	"grade_level" text,
	"status" text DEFAULT 'active' NOT NULL,
	"external_ids" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "user_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"sso_subject" text,
	"auth_status" text DEFAULT 'provisioned' NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"domain" text NOT NULL,
	"statement" text NOT NULL,
	"baseline" text,
	"target" text,
	"measurement_method" text,
	"reporting_cadence" text,
	"owner_kind" "responsible_party_kind",
	"owner_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "iep_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"effective_at" timestamp with time zone NOT NULL,
	"superseded_at" timestamp with time zone,
	"approval_state" "approval_state" DEFAULT 'draft' NOT NULL,
	"source_document_id" text,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ieps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" "iep_status" DEFAULT 'active' NOT NULL,
	"initial_effective_date" date NOT NULL,
	"annual_review_due_at" timestamp with time zone,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meetings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"meeting_type" "meeting_type" NOT NULL,
	"scheduled_at" timestamp with time zone,
	"held_at" timestamp with time zone,
	"participants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notice_sent_at" timestamp with time zone,
	"minutes_doc_id" text,
	"organizer_person_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"service_type" "service_type" NOT NULL,
	"provider_kind" "responsible_party_kind",
	"provider_id" uuid,
	"minutes" integer,
	"frequency" text,
	"location" text,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_obligations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"support_type" "support_type" NOT NULL,
	"description" text NOT NULL,
	"setting_scope" text,
	"frequency" text,
	"conditions" text,
	"responsible_party_kind" "responsible_party_kind",
	"responsible_party_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evidence_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"iep_version_id" uuid,
	"goal_id" uuid,
	"support_id" uuid,
	"service_id" uuid,
	"captured_by" uuid,
	"captured_at" timestamp with time zone NOT NULL,
	"artifact_type" text NOT NULL,
	"storage_ref" text,
	"summary" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goal_measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"value" text,
	"rubric" text,
	"captured_by" uuid,
	"evidence_ref" uuid,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "implementation_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"recipient_person_id" uuid NOT NULL,
	"responsibility_ref" text NOT NULL,
	"channel" "notice_channel" DEFAULT 'in_app' NOT NULL,
	"status" "notice_status" DEFAULT 'pending' NOT NULL,
	"delivered_at" timestamp with time zone,
	"acknowledged_at" timestamp with time zone,
	"failure_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"provider_person_id" uuid,
	"minutes_delivered" integer,
	"scheduled_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"status" "session_status" DEFAULT 'scheduled' NOT NULL,
	"miss_reason" text,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid,
	"task_type" "task_type" NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"owner_person_id" uuid,
	"due_at" timestamp with time zone,
	"status" "task_status" DEFAULT 'open' NOT NULL,
	"source_ref" text,
	"escalation_rule_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "search_chunks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"corpus" text NOT NULL,
	"entity_kind" "node_kind" NOT NULL,
	"entity_id" uuid NOT NULL,
	"student_id" uuid,
	"iep_version_id" uuid,
	"visibility_class" "privacy_tier" NOT NULL,
	"text" text NOT NULL,
	"embedding" vector(1536),
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"source_document_id" text,
	"source_span" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_person_id_persons_id_fk" FOREIGN KEY ("actor_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "domain_events" ADD CONSTRAINT "domain_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communication_threads" ADD CONSTRAINT "communication_threads_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communication_threads" ADD CONSTRAINT "communication_threads_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communication_threads" ADD CONSTRAINT "communication_threads_created_by_persons_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_consenting_party_person_id_persons_id_fk" FOREIGN KEY ("consenting_party_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_thread_id_communication_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."communication_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_person_id_persons_id_fk" FOREIGN KEY ("sender_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "effective_access" ADD CONSTRAINT "effective_access_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graph_edges" ADD CONSTRAINT "graph_edges_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_group_id_student_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."student_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_enrollments" ADD CONSTRAINT "section_enrollments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_enrollments" ADD CONSTRAINT "section_enrollments_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_enrollments" ADD CONSTRAINT "section_enrollments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_org_unit_id_org_units_id_fk" FOREIGN KEY ("org_unit_id") REFERENCES "public"."org_units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_teacher_of_record_id_persons_id_fk" FOREIGN KEY ("teacher_of_record_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_groups" ADD CONSTRAINT "student_groups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_groups" ADD CONSTRAINT "student_groups_org_unit_id_org_units_id_fk" FOREIGN KEY ("org_unit_id") REFERENCES "public"."org_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_groups" ADD CONSTRAINT "student_groups_owner_person_id_persons_id_fk" FOREIGN KEY ("owner_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_primary_school_id_org_units_id_fk" FOREIGN KEY ("primary_school_id") REFERENCES "public"."org_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_accounts" ADD CONSTRAINT "user_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_accounts" ADD CONSTRAINT "user_accounts_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iep_versions" ADD CONSTRAINT "iep_versions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iep_versions" ADD CONSTRAINT "iep_versions_iep_id_ieps_id_fk" FOREIGN KEY ("iep_id") REFERENCES "public"."ieps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ieps" ADD CONSTRAINT "ieps_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ieps" ADD CONSTRAINT "ieps_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_organizer_person_id_persons_id_fk" FOREIGN KEY ("organizer_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_obligations" ADD CONSTRAINT "support_obligations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_obligations" ADD CONSTRAINT "support_obligations_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_support_id_support_obligations_id_fk" FOREIGN KEY ("support_id") REFERENCES "public"."support_obligations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_service_id_service_plans_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."service_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_captured_by_persons_id_fk" FOREIGN KEY ("captured_by") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_measurements" ADD CONSTRAINT "goal_measurements_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_measurements" ADD CONSTRAINT "goal_measurements_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_measurements" ADD CONSTRAINT "goal_measurements_captured_by_persons_id_fk" FOREIGN KEY ("captured_by") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_notices" ADD CONSTRAINT "implementation_notices_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_notices" ADD CONSTRAINT "implementation_notices_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_notices" ADD CONSTRAINT "implementation_notices_recipient_person_id_persons_id_fk" FOREIGN KEY ("recipient_person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_sessions" ADD CONSTRAINT "service_sessions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_sessions" ADD CONSTRAINT "service_sessions_service_id_service_plans_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."service_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_sessions" ADD CONSTRAINT "service_sessions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_sessions" ADD CONSTRAINT "service_sessions_provider_person_id_persons_id_fk" FOREIGN KEY ("provider_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_person_id_persons_id_fk" FOREIGN KEY ("owner_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_chunks" ADD CONSTRAINT "search_chunks_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_resource_idx" ON "audit_logs" USING btree ("resource_kind","resource_id");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_person_id");--> statement-breakpoint
CREATE INDEX "domain_events_aggregate_idx" ON "domain_events" USING btree ("aggregate_kind","aggregate_id");--> statement-breakpoint
CREATE INDEX "domain_events_outbox_idx" ON "domain_events" USING btree ("outbox_status");--> statement-breakpoint
CREATE INDEX "threads_student_idx" ON "communication_threads" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "consents_student_idx" ON "consent_records" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "consents_status_idx" ON "consent_records" USING btree ("status");--> statement-breakpoint
CREATE INDEX "messages_thread_idx" ON "messages" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "effective_access_user_idx" ON "effective_access" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "effective_access_resource_idx" ON "effective_access" USING btree ("resource_kind","resource_id");--> statement-breakpoint
CREATE INDEX "graph_edges_subject_idx" ON "graph_edges" USING btree ("tenant_id","predicate","subject_id");--> statement-breakpoint
CREATE INDEX "graph_edges_object_idx" ON "graph_edges" USING btree ("tenant_id","predicate","object_id");--> statement-breakpoint
CREATE INDEX "graph_edges_scope_idx" ON "graph_edges" USING btree ("tenant_id","scope_kind","scope_id","predicate");--> statement-breakpoint
CREATE INDEX "group_memberships_group_idx" ON "group_memberships" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "group_memberships_student_idx" ON "group_memberships" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "org_units_tenant_idx" ON "org_units" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "persons_tenant_idx" ON "persons" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "persons_email_idx" ON "persons" USING btree ("email");--> statement-breakpoint
CREATE INDEX "role_assignments_person_idx" ON "role_assignments" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "role_assignments_scope_idx" ON "role_assignments" USING btree ("scope_kind","scope_id");--> statement-breakpoint
CREATE INDEX "enrollments_section_idx" ON "section_enrollments" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "enrollments_student_idx" ON "section_enrollments" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "sections_tenant_idx" ON "sections" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "sections_org_idx" ON "sections" USING btree ("org_unit_id");--> statement-breakpoint
CREATE INDEX "student_groups_tenant_idx" ON "student_groups" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "student_guardians_student_idx" ON "student_guardians" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "student_guardians_person_idx" ON "student_guardians" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "students_tenant_idx" ON "students" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "students_school_idx" ON "students" USING btree ("primary_school_id");--> statement-breakpoint
CREATE INDEX "user_accounts_person_idx" ON "user_accounts" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "goals_iep_version_idx" ON "goals" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "iep_versions_iep_idx" ON "iep_versions" USING btree ("iep_id");--> statement-breakpoint
CREATE INDEX "iep_versions_effective_idx" ON "iep_versions" USING btree ("effective_at");--> statement-breakpoint
CREATE INDEX "ieps_student_idx" ON "ieps" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "meetings_student_idx" ON "meetings" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "services_iep_version_idx" ON "service_plans" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "supports_iep_version_idx" ON "support_obligations" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "evidence_student_idx" ON "evidence_items" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "evidence_goal_idx" ON "evidence_items" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "goal_measurements_goal_idx" ON "goal_measurements" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "notices_iep_version_idx" ON "implementation_notices" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "notices_recipient_idx" ON "implementation_notices" USING btree ("recipient_person_id");--> statement-breakpoint
CREATE INDEX "notices_status_idx" ON "implementation_notices" USING btree ("status");--> statement-breakpoint
CREATE INDEX "service_sessions_service_idx" ON "service_sessions" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "service_sessions_student_idx" ON "service_sessions" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "tasks_owner_idx" ON "tasks" USING btree ("owner_person_id");--> statement-breakpoint
CREATE INDEX "tasks_student_idx" ON "tasks" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "tasks_status_idx" ON "tasks" USING btree ("status");--> statement-breakpoint
CREATE INDEX "search_chunks_tenant_corpus_idx" ON "search_chunks" USING btree ("tenant_id","corpus");--> statement-breakpoint
CREATE INDEX "search_chunks_entity_idx" ON "search_chunks" USING btree ("entity_kind","entity_id");--> statement-breakpoint
CREATE INDEX "search_chunks_student_idx" ON "search_chunks" USING btree ("student_id");