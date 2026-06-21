CREATE TABLE "behavior_observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"author_person_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"antecedent" text NOT NULL,
	"behavior" text NOT NULL,
	"consequence" text NOT NULL,
	"duration_seconds" integer,
	"intensity" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "behavior_observations" ADD CONSTRAINT "behavior_observations_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "behavior_observations" ADD CONSTRAINT "behavior_observations_author_person_id_users_id_fk" FOREIGN KEY ("author_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "behavior_observations_student_idx" ON "behavior_observations" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "behavior_observations_occurred_idx" ON "behavior_observations" USING btree ("occurred_at");