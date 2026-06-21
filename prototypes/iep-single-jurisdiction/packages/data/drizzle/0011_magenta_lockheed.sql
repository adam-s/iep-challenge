CREATE TYPE "public"."evaluation_state" AS ENUM('consent_pending', 'in_progress', 'report_drafted', 'report_finalized', 'eligibility_determined');--> statement-breakpoint
CREATE TYPE "public"."evaluation_type" AS ENUM('initial_fie', 'reevaluation', 'section_504_evaluation');--> statement-breakpoint
CREATE TABLE "evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"evaluation_type" "evaluation_type" NOT NULL,
	"state" "evaluation_state" DEFAULT 'consent_pending' NOT NULL,
	"consent_received_at" date,
	"report_due_at" date,
	"report_finalized_at" date,
	"eligibility_determined_at" date,
	"eligibility_outcome" text,
	"conducted_by_person_id" uuid,
	"assessments_conducted" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reed_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"evaluation_id" uuid,
	"conducted_at" date NOT NULL,
	"attendees" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"additional_assessments_needed" boolean DEFAULT false NOT NULL,
	"rationale" text,
	"parent_informed_of_right_to_request_at" date,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_conducted_by_person_id_users_id_fk" FOREIGN KEY ("conducted_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reed_records" ADD CONSTRAINT "reed_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reed_records" ADD CONSTRAINT "reed_records_evaluation_id_evaluations_id_fk" FOREIGN KEY ("evaluation_id") REFERENCES "public"."evaluations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "evaluations_student_idx" ON "evaluations" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "evaluations_state_idx" ON "evaluations" USING btree ("state");--> statement-breakpoint
CREATE INDEX "reed_records_student_idx" ON "reed_records" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "reed_records_evaluation_idx" ON "reed_records" USING btree ("evaluation_id");