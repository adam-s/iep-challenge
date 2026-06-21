CREATE TYPE "public"."responsible_party_kind" AS ENUM('person', 'role', 'team');--> statement-breakpoint
CREATE TYPE "public"."service_type" AS ENUM('special_education', 'speech_language', 'occupational_therapy', 'physical_therapy', 'counseling', 'behavioral_support', 'other_related_service');--> statement-breakpoint
CREATE TYPE "public"."support_type" AS ENUM('accommodation', 'supplementary_aid', 'modification', 'support_for_school_personnel', 'assistive_technology');--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"domain" text NOT NULL,
	"statement" text NOT NULL,
	"baseline" text,
	"target" text,
	"measurement_method" text,
	"reporting_cadence" text,
	"owner_kind" "responsible_party_kind",
	"owner_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"service_type" "service_type" NOT NULL,
	"provider_kind" "responsible_party_kind",
	"provider_id" uuid,
	"minutes" integer,
	"frequency" text,
	"location" text,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_obligations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"support_type" "support_type" NOT NULL,
	"description" text NOT NULL,
	"setting_scope" text,
	"frequency" text,
	"conditions" text,
	"responsible_party_kind" "responsible_party_kind",
	"responsible_party_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_obligations" ADD CONSTRAINT "support_obligations_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goals_iep_version_idx" ON "goals" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "service_plans_iep_version_idx" ON "service_plans" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "support_obligations_iep_version_idx" ON "support_obligations" USING btree ("iep_version_id");