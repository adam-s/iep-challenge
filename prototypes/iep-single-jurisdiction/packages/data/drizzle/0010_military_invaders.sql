CREATE TYPE "public"."prompt_level" AS ENUM('independent', 'verbal', 'gestural', 'model', 'partial_physical', 'full_physical');--> statement-breakpoint
CREATE TABLE "interactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"captured_by_person_id" uuid,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"prompt_level" "prompt_level" NOT NULL,
	"result_value" numeric(8, 2),
	"duration_minutes" integer,
	"setting" text,
	"notes" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "flagged_for_revision_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "flag_reason" text;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_captured_by_person_id_users_id_fk" FOREIGN KEY ("captured_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interactions_student_idx" ON "interactions" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "interactions_goal_captured_idx" ON "interactions" USING btree ("goal_id","captured_at");