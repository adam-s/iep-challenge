CREATE TYPE "public"."approval_state" AS ENUM('draft', 'in_review', 'approved', 'effective', 'superseded', 'archived');--> statement-breakpoint
CREATE TYPE "public"."meeting_subtype" AS ENUM('annual', 'initial_post_fie', 'manifestation_determination', 'transition', 'dismissal_exit', 'amendment_without_meeting', 'reevaluation');--> statement-breakpoint
CREATE TABLE "iep_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"iep_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"approval_state" "approval_state" DEFAULT 'draft' NOT NULL,
	"current_snapshot" jsonb NOT NULL,
	"effective_at" timestamp with time zone,
	"superseded_at" timestamp with time zone,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ieps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meetings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"subtype" "meeting_subtype" NOT NULL,
	"notice_sent_at" timestamp with time zone,
	"scheduled_at" timestamp with time zone,
	"recess_started_at" timestamp with time zone,
	"recess_ends_at" timestamp with time zone,
	"recess_waived_at" timestamp with time zone,
	"forced_implementation_at" timestamp with time zone,
	"recorded_at" timestamp with time zone,
	"finalized_at" timestamp with time zone,
	"participants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"special_factors_considered" jsonb,
	"recorder_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "iep_versions" ADD CONSTRAINT "iep_versions_iep_id_ieps_id_fk" FOREIGN KEY ("iep_id") REFERENCES "public"."ieps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ieps" ADD CONSTRAINT "ieps_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "iep_versions_iep_idx" ON "iep_versions" USING btree ("iep_id");--> statement-breakpoint
CREATE UNIQUE INDEX "iep_versions_iep_version_idx" ON "iep_versions" USING btree ("iep_id","version_number");--> statement-breakpoint
CREATE INDEX "meetings_iep_version_idx" ON "meetings" USING btree ("iep_version_id");