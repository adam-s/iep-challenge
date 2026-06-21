CREATE TYPE "public"."approval_state" AS ENUM('draft', 'in_review', 'approved', 'effective', 'superseded', 'archived');--> statement-breakpoint
CREATE TYPE "public"."goal_domain" AS ENUM('academic', 'behavior', 'communication', 'motor', 'sel', 'adaptive', 'transition');--> statement-breakpoint
CREATE TYPE "public"."iep_status" AS ENUM('draft', 'active', 'superseded', 'archived');--> statement-breakpoint
CREATE TYPE "public"."measurement_type" AS ENUM('trial', 'percent', 'frequency', 'duration', 'rate', 'rubric');--> statement-breakpoint
CREATE TYPE "public"."person_status" AS ENUM('active', 'inactive', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."prompt_level" AS ENUM('independent', 'verbal', 'gestural', 'model', 'partial_physical', 'full_physical');--> statement-breakpoint
CREATE TYPE "public"."responsible_party_kind" AS ENUM('person', 'role', 'team');--> statement-breakpoint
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
CREATE TABLE "students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"legal_name" text NOT NULL,
	"preferred_name" text,
	"dob" date,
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
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"domain" "goal_domain" NOT NULL,
	"statement" text NOT NULL,
	"baseline" text,
	"target" text,
	"measurement_method" text,
	"measurement_type" "measurement_type" NOT NULL,
	"criterion_value" numeric,
	"criterion_unit" text,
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
CREATE TABLE "interactions" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"duration_minutes" integer,
	"setting" text,
	"group_size" integer DEFAULT 1 NOT NULL,
	"prompt_level" "prompt_level" NOT NULL,
	"result_value" numeric,
	"result_trials_correct" integer,
	"result_trials_total" integer,
	"notes" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "interactions_pkey" PRIMARY KEY("id","captured_at")
);
--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iep_versions" ADD CONSTRAINT "iep_versions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iep_versions" ADD CONSTRAINT "iep_versions_iep_id_ieps_id_fk" FOREIGN KEY ("iep_id") REFERENCES "public"."ieps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ieps" ADD CONSTRAINT "ieps_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ieps" ADD CONSTRAINT "ieps_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_provider_id_persons_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."persons"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "persons_tenant_idx" ON "persons" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "persons_email_idx" ON "persons" USING btree ("email");--> statement-breakpoint
CREATE INDEX "students_tenant_idx" ON "students" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "goals_iep_version_idx" ON "goals" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "iep_versions_iep_idx" ON "iep_versions" USING btree ("iep_id");--> statement-breakpoint
CREATE INDEX "iep_versions_effective_idx" ON "iep_versions" USING btree ("effective_at");--> statement-breakpoint
CREATE INDEX "ieps_student_idx" ON "ieps" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "interactions_student_captured_idx" ON "interactions" USING btree ("student_id","captured_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "interactions_goal_captured_idx" ON "interactions" USING btree ("goal_id","captured_at" DESC NULLS LAST);