CREATE TYPE "public"."transfer_direction" AS ENUM('in', 'out');--> statement-breakpoint
CREATE TYPE "public"."transfer_status" AS ENUM('transfer_pending', 'records_requested', 'records_received', 'comparable_services_in_effect', 'receiving_ard_held', 'closed');--> statement-breakpoint
CREATE TABLE "student_transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"direction" "transfer_direction" NOT NULL,
	"status" "transfer_status" DEFAULT 'records_requested' NOT NULL,
	"partner_lea" text,
	"initiated_at" timestamp with time zone NOT NULL,
	"initiated_by_person_id" uuid,
	"records_transmittal_deadline_at" date,
	"records_transmitted_at" timestamp with time zone,
	"records_received_at" timestamp with time zone,
	"comparable_services_started_at" timestamp with time zone,
	"receiving_ard_deadline_at" date,
	"receiving_ard_held_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"notes" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_transfers_receiving_ard_window" CHECK ("student_transfers"."receiving_ard_deadline_at" IS NULL OR "student_transfers"."comparable_services_started_at" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "ieps" ADD COLUMN "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "student_transfers" ADD CONSTRAINT "student_transfers_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_transfers" ADD CONSTRAINT "student_transfers_initiated_by_person_id_users_id_fk" FOREIGN KEY ("initiated_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "student_transfers_student_idx" ON "student_transfers" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "student_transfers_status_idx" ON "student_transfers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "student_transfers_initiated_at_idx" ON "student_transfers" USING btree ("initiated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "student_transfers_one_open_per_student" ON "student_transfers" USING btree ("student_id") WHERE status <> 'closed';