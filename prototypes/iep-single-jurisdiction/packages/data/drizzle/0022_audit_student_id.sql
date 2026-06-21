ALTER TABLE "audit_logs" ADD COLUMN "student_id" uuid;--> statement-breakpoint
CREATE INDEX "audit_logs_student_occurred_idx" ON "audit_logs" USING btree ("student_id","occurred_at");