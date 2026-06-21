CREATE TYPE "public"."progress_report_entry_status" AS ENUM('met', 'continued', 'modified', 'discontinued');--> statement-breakpoint
CREATE TYPE "public"."progress_report_status" AS ENUM('draft', 'finalized', 'delivered');--> statement-breakpoint
CREATE TABLE "progress_report_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"progress_report_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"status" "progress_report_entry_status" NOT NULL,
	"narrative" text,
	"overridden_by_person_id" uuid,
	"overridden_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "progress_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"window_end" timestamp with time zone NOT NULL,
	"status" "progress_report_status" DEFAULT 'draft' NOT NULL,
	"narrative" text,
	"drafted_by_person_id" uuid,
	"finalized_at" timestamp with time zone,
	"finalized_by_person_id" uuid,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "progress_report_entries" ADD CONSTRAINT "progress_report_entries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_report_entries" ADD CONSTRAINT "progress_report_entries_progress_report_id_progress_reports_id_fk" FOREIGN KEY ("progress_report_id") REFERENCES "public"."progress_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_report_entries" ADD CONSTRAINT "progress_report_entries_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_report_entries" ADD CONSTRAINT "progress_report_entries_overridden_by_person_id_persons_id_fk" FOREIGN KEY ("overridden_by_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_drafted_by_person_id_persons_id_fk" FOREIGN KEY ("drafted_by_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_finalized_by_person_id_persons_id_fk" FOREIGN KEY ("finalized_by_person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "progress_report_entries_report_idx" ON "progress_report_entries" USING btree ("progress_report_id");--> statement-breakpoint
CREATE INDEX "progress_report_entries_goal_idx" ON "progress_report_entries" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "progress_reports_iep_version_idx" ON "progress_reports" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "progress_reports_status_idx" ON "progress_reports" USING btree ("status");