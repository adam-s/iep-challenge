CREATE TYPE "public"."records_request_status" AS ENUM('received', 'producing', 'delivered', 'explanation_provided', 'closed');--> statement-breakpoint
CREATE TABLE "records_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"requesting_party_person_id" uuid NOT NULL,
	"status" "records_request_status" DEFAULT 'received' NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"requested_records" jsonb NOT NULL,
	"response_due_at" timestamp with time zone,
	"responded_at" timestamp with time zone,
	"response_records_ref" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "records_requests" ADD CONSTRAINT "records_requests_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records_requests" ADD CONSTRAINT "records_requests_requesting_party_person_id_users_id_fk" FOREIGN KEY ("requesting_party_person_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "records_requests_student_idx" ON "records_requests" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "records_requests_status_idx" ON "records_requests" USING btree ("status");