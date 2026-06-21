CREATE TABLE "ard_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"meeting_id" uuid NOT NULL,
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
ALTER TABLE "ard_decisions" ADD CONSTRAINT "ard_decisions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ard_decisions" ADD CONSTRAINT "ard_decisions_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ard_decisions" ADD CONSTRAINT "ard_decisions_recorded_by_person_id_persons_id_fk" FOREIGN KEY ("recorded_by_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ard_decisions_meeting_idx" ON "ard_decisions" USING btree ("meeting_id");