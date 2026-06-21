CREATE TYPE "public"."lesson_assessment_type" AS ENUM('none', 'formative', 'summative');--> statement-breakpoint
CREATE TYPE "public"."lesson_demand_kind" AS ENUM('text_heavy', 'multi_step', 'novel_content', 'fast_paced', 'group_work', 'fine_motor', 'sustained_attention', 'abstract_reasoning', 'oral_response', 'written_response');--> statement-breakpoint
CREATE TYPE "public"."outcome_rubric" AS ENUM('independent', 'with_prompt', 'with_support', 'not_yet');--> statement-breakpoint
CREATE TYPE "public"."support_delivery_state" AS ENUM('delivered', 'modified', 'not_applicable', 'blocked', 'not_yet');--> statement-breakpoint
CREATE TABLE "lesson_demands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"demand_kind" "lesson_demand_kind" NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"title" text NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"duration_minutes" integer,
	"standards" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"assessment_type" "lesson_assessment_type" DEFAULT 'none' NOT NULL,
	"created_by_person_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lesson_demands" ADD CONSTRAINT "lesson_demands_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_demands" ADD CONSTRAINT "lesson_demands_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_created_by_person_id_persons_id_fk" FOREIGN KEY ("created_by_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lesson_demands_lesson_idx" ON "lesson_demands" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "lesson_demands_kind_idx" ON "lesson_demands" USING btree ("demand_kind");--> statement-breakpoint
CREATE INDEX "lessons_tenant_idx" ON "lessons" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "lessons_section_scheduled_idx" ON "lessons" USING btree ("tenant_id","section_id","scheduled_at");