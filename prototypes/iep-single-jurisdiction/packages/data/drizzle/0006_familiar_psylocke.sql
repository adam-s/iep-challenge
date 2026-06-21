CREATE TYPE "public"."pwn_scope" AS ENUM('identification', 'evaluation', 'placement', 'fape_provision');--> statement-breakpoint
CREATE TYPE "public"."pwn_status" AS ENUM('drafted', 'delivered', 'acknowledged', 'unacknowledged_after_window');--> statement-breakpoint
CREATE TYPE "public"."pwn_trigger" AS ENUM('propose_initiate', 'propose_change', 'refuse_initiate', 'refuse_change');--> statement-breakpoint
CREATE TABLE "prior_written_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"trigger_event" "pwn_trigger" NOT NULL,
	"trigger_scope" "pwn_scope" NOT NULL,
	"status" "pwn_status" DEFAULT 'drafted' NOT NULL,
	"action_description" text,
	"rationale" text,
	"evaluation_basis" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"procedural_safeguards_statement" text,
	"parent_assistance_sources" text,
	"options_considered" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"other_relevant_factors" text,
	"parent_language" text DEFAULT 'en' NOT NULL,
	"translated_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"delivery_channel" "notice_channel",
	"acknowledged_at" timestamp with time zone,
	"proposed_effective_date" date,
	"drafted_by_person_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "prior_written_notices" ADD CONSTRAINT "prior_written_notices_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prior_written_notices" ADD CONSTRAINT "prior_written_notices_drafted_by_person_id_users_id_fk" FOREIGN KEY ("drafted_by_person_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pwn_student_idx" ON "prior_written_notices" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "pwn_status_idx" ON "prior_written_notices" USING btree ("status");