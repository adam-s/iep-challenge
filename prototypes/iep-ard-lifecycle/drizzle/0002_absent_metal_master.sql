CREATE TYPE "public"."ard_agreement" AS ENUM('agreed', 'agreed_with_exceptions', 'disagreed', 'abstained');--> statement-breakpoint
CREATE TYPE "public"."meeting_subtype" AS ENUM('initial_post_fie', 'annual', 'amendment_without_meeting', 'manifestation_determination', 'reevaluation', 'transition', 'dismissal_exit', 'interim_revision');--> statement-breakpoint
CREATE TABLE "ard_amendments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"meeting_id" uuid NOT NULL,
	"proposer_person_id" uuid,
	"proposed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"signed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	"scope_diff" jsonb DEFAULT '{"fields":[]}'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ard_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"meeting_id" uuid,
	"kind" text NOT NULL,
	"narrative" text NOT NULL,
	"pwn_trigger_event" text,
	"pwn_trigger_scope" text,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recorded_by_person_id" uuid,
	"pwn_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN "subtype" "meeting_subtype";--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN "recess_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN "recess_ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN "special_factors_considered" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN "notice_waiver_signed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN "recess_waived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "meetings" ADD COLUMN "forced_implementation_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ard_amendments" ADD CONSTRAINT "ard_amendments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ard_amendments" ADD CONSTRAINT "ard_amendments_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ard_amendments" ADD CONSTRAINT "ard_amendments_proposer_person_id_persons_id_fk" FOREIGN KEY ("proposer_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ard_decisions" ADD CONSTRAINT "ard_decisions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ard_decisions" ADD CONSTRAINT "ard_decisions_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ard_decisions" ADD CONSTRAINT "ard_decisions_recorded_by_person_id_persons_id_fk" FOREIGN KEY ("recorded_by_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ard_amendments_meeting_idx" ON "ard_amendments" USING btree ("meeting_id");--> statement-breakpoint
CREATE INDEX "ard_decisions_meeting_idx" ON "ard_decisions" USING btree ("meeting_id");--> statement-breakpoint
CREATE INDEX "meetings_subtype_idx" ON "meetings" USING btree ("subtype");