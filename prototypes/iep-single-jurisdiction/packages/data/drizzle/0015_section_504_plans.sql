CREATE TABLE "section_504_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"handicap_basis" text NOT NULL,
	"major_life_activity_limited" text NOT NULL,
	"accommodations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"placement_committee" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"effective_at" date NOT NULL,
	"next_reevaluation_due_at" date,
	"next_annual_review_at" date,
	"coordinator_person_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "section_504_plans" ADD CONSTRAINT "section_504_plans_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_504_plans" ADD CONSTRAINT "section_504_plans_coordinator_person_id_users_id_fk" FOREIGN KEY ("coordinator_person_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "section_504_plans_student_idx" ON "section_504_plans" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "section_504_plans_effective_at_idx" ON "section_504_plans" USING btree ("effective_at");