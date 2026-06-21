CREATE TYPE "public"."discipline_placement_state" AS ENUM('in_placement', 'removed_short_term', 'tracking_with_services', 'stay_put_in_iaes', 'expelled');--> statement-breakpoint
CREATE TYPE "public"."discipline_reason" AS ENUM('behavioral_infraction', 'code_of_conduct_violation', 'weapons', 'drugs', 'serious_bodily_injury', 'threat', 'other');--> statement-breakpoint
CREATE TYPE "public"."iaes_special_circumstance" AS ENUM('weapons', 'drugs', 'serious_bodily_injury');--> statement-breakpoint
CREATE TYPE "public"."manifestation_outcome" AS ENUM('pending', 'yes_manifestation', 'no_manifestation');--> statement-breakpoint
CREATE TABLE "discipline_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"school_year" text NOT NULL,
	"incident_date" date NOT NULL,
	"duration_school_days" integer DEFAULT 1 NOT NULL,
	"reason" "discipline_reason" NOT NULL,
	"reason_description" text,
	"placement_state" "discipline_placement_state" DEFAULT 'removed_short_term' NOT NULL,
	"similar_behavior_flag" boolean DEFAULT false NOT NULL,
	"similar_circumstances_flag" boolean DEFAULT false NOT NULL,
	"services_provided_from_day_11" boolean DEFAULT false NOT NULL,
	"recorded_by_person_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "iaes_placements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"special_circumstance" "iaes_special_circumstance" NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"actual_end_date" date,
	"appeal_filed_at" date,
	"stay_put_active" boolean DEFAULT false NOT NULL,
	"hearing_decision_at" date,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manifestation_determinations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"trigger_incident_id" uuid,
	"placement_change_decision_at" date NOT NULL,
	"deadline_at" date NOT NULL,
	"held_at" date,
	"outcome" "manifestation_outcome" DEFAULT 'pending' NOT NULL,
	"rationale" text,
	"fba_conducted" boolean DEFAULT false NOT NULL,
	"bip_reviewed" boolean DEFAULT false NOT NULL,
	"signed_by_person_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restraint_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"description" text NOT NULL,
	"applied_by_person_id" uuid,
	"parent_notified_at" timestamp with time zone,
	"tea_format_documented" boolean DEFAULT false NOT NULL,
	"tea_format_documented_at" timestamp with time zone,
	"documented_by_person_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "discipline_incidents" ADD CONSTRAINT "discipline_incidents_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discipline_incidents" ADD CONSTRAINT "discipline_incidents_recorded_by_person_id_users_id_fk" FOREIGN KEY ("recorded_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iaes_placements" ADD CONSTRAINT "iaes_placements_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifestation_determinations" ADD CONSTRAINT "manifestation_determinations_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifestation_determinations" ADD CONSTRAINT "manifestation_determinations_trigger_incident_id_discipline_incidents_id_fk" FOREIGN KEY ("trigger_incident_id") REFERENCES "public"."discipline_incidents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifestation_determinations" ADD CONSTRAINT "manifestation_determinations_signed_by_person_id_users_id_fk" FOREIGN KEY ("signed_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restraint_incidents" ADD CONSTRAINT "restraint_incidents_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restraint_incidents" ADD CONSTRAINT "restraint_incidents_applied_by_person_id_users_id_fk" FOREIGN KEY ("applied_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restraint_incidents" ADD CONSTRAINT "restraint_incidents_documented_by_person_id_users_id_fk" FOREIGN KEY ("documented_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "discipline_student_year_idx" ON "discipline_incidents" USING btree ("student_id","school_year");--> statement-breakpoint
CREATE INDEX "discipline_date_idx" ON "discipline_incidents" USING btree ("incident_date");--> statement-breakpoint
CREATE INDEX "iaes_student_idx" ON "iaes_placements" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "iaes_stay_put_idx" ON "iaes_placements" USING btree ("stay_put_active");--> statement-breakpoint
CREATE INDEX "manifestations_student_idx" ON "manifestation_determinations" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "manifestations_outcome_idx" ON "manifestation_determinations" USING btree ("outcome");--> statement-breakpoint
CREATE INDEX "manifestations_deadline_idx" ON "manifestation_determinations" USING btree ("deadline_at");--> statement-breakpoint
CREATE INDEX "restraints_student_idx" ON "restraint_incidents" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "restraints_occurred_idx" ON "restraint_incidents" USING btree ("occurred_at");