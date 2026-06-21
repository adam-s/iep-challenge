CREATE TYPE "public"."support_type" AS ENUM('accommodation', 'supplementary_aid', 'modification', 'support_for_school_personnel', 'assistive_technology');--> statement-breakpoint
CREATE TABLE "support_obligations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"iep_version_id" uuid NOT NULL,
	"support_type" "support_type" NOT NULL,
	"description" text NOT NULL,
	"setting_scope" text,
	"frequency" text,
	"conditions" text,
	"responsible_party_kind" "responsible_party_kind",
	"responsible_party_id" uuid,
	"display_order" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "display_order" integer;--> statement-breakpoint
ALTER TABLE "support_obligations" ADD CONSTRAINT "support_obligations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_obligations" ADD CONSTRAINT "support_obligations_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "supports_iep_version_idx" ON "support_obligations" USING btree ("iep_version_id");--> statement-breakpoint
CREATE INDEX "supports_tenant_idx" ON "support_obligations" USING btree ("tenant_id");