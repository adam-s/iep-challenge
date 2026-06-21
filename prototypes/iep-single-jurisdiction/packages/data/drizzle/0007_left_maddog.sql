CREATE TYPE "public"."consent_status" AS ENUM('requested', 'received', 'refused', 'revoked', 'expired', 'not_required_exception', 'nonresponse_after_reasonable_effort');--> statement-breakpoint
CREATE TYPE "public"."consent_type" AS ENUM('initial_evaluation', 'initial_services', 'reevaluation', 'amendment_without_meeting', 'meeting_participation', 'records_release', 'outside_agency_participation');--> statement-breakpoint
CREATE TYPE "public"."consenting_party_kind" AS ENUM('parent', 'guardian', 'self_student', 'agency');--> statement-breakpoint
CREATE TABLE "consent_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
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
	"preceding_pwn_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_consenting_party_person_id_users_id_fk" FOREIGN KEY ("consenting_party_person_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_preceding_pwn_id_prior_written_notices_id_fk" FOREIGN KEY ("preceding_pwn_id") REFERENCES "public"."prior_written_notices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "consent_records_student_idx" ON "consent_records" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "consent_records_status_idx" ON "consent_records" USING btree ("status");