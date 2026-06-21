ALTER TABLE "iep_versions" ADD COLUMN "implementation_effective_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "implementation_notices" ADD COLUMN "effective_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "implementation_notices" ADD COLUMN "role_assignment_slice" jsonb;