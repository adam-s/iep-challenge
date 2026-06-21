CREATE TYPE "public"."notice_channel" AS ENUM('email', 'in_app', 'portal', 'sms', 'paper');--> statement-breakpoint
CREATE TYPE "public"."notice_status" AS ENUM('pending', 'delivered', 'acknowledged', 'failed');--> statement-breakpoint
CREATE TABLE "implementation_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"recipient_person_id" uuid NOT NULL,
	"responsibility_ref" text NOT NULL,
	"channel" "notice_channel" DEFAULT 'in_app' NOT NULL,
	"status" "notice_status" DEFAULT 'pending' NOT NULL,
	"delivered_at" timestamp with time zone,
	"acknowledged_at" timestamp with time zone,
	"failure_reason" text,
	"effective_at" timestamp with time zone,
	"role_assignment_slice" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "implementation_notices" ADD CONSTRAINT "implementation_notices_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_notices" ADD CONSTRAINT "implementation_notices_recipient_person_id_users_id_fk" FOREIGN KEY ("recipient_person_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "implementation_notices_recipient_idx" ON "implementation_notices" USING btree ("recipient_person_id","status");--> statement-breakpoint
CREATE INDEX "implementation_notices_version_idx" ON "implementation_notices" USING btree ("iep_version_id");