CREATE TYPE "public"."messaging_audience_basis" AS ENUM('guardian_of', 'case_manages', 'teaches', 'serves', 'responsible_for', 'system');--> statement-breakpoint
CREATE TYPE "public"."messaging_message_origin" AS ENUM('human', 'system');--> statement-breakpoint
CREATE TYPE "public"."messaging_thread_kind" AS ENUM('parent_cm_1to1', 'plan_team', 'specialist_cm_per_eval', 'district_announcement', 'meeting_thread', 'discipline_review', 'evaluation_thread');--> statement-breakpoint
CREATE TABLE "messaging_message_reads" (
	"message_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messaging_message_reads_message_id_person_id_pk" PRIMARY KEY("message_id","person_id")
);
--> statement-breakpoint
CREATE TABLE "messaging_thread_audience_resolutions" (
	"thread_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"basis" "messaging_audience_basis" NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messaging_thread_audience_resolutions_thread_id_person_id_pk" PRIMARY KEY("thread_id","person_id")
);
--> statement-breakpoint
CREATE TABLE "messaging_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" uuid NOT NULL,
	"sender_person_id" uuid,
	"origin" "messaging_message_origin" DEFAULT 'human' NOT NULL,
	"body" text NOT NULL,
	"related_event" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messaging_threads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid,
	"iep_version_id" uuid,
	"meeting_id" uuid,
	"thread_kind" "messaging_thread_kind" NOT NULL,
	"audience_selector" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_person_id" uuid,
	"archived_at" timestamp with time zone,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "messaging_message_reads" ADD CONSTRAINT "messaging_message_reads_message_id_messaging_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messaging_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_message_reads" ADD CONSTRAINT "messaging_message_reads_person_id_users_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_thread_audience_resolutions" ADD CONSTRAINT "messaging_thread_audience_resolutions_thread_id_messaging_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."messaging_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_thread_audience_resolutions" ADD CONSTRAINT "messaging_thread_audience_resolutions_person_id_users_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_messages" ADD CONSTRAINT "messaging_messages_thread_id_messaging_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."messaging_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_messages" ADD CONSTRAINT "messaging_messages_sender_person_id_users_id_fk" FOREIGN KEY ("sender_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_threads" ADD CONSTRAINT "messaging_threads_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_threads" ADD CONSTRAINT "messaging_threads_iep_version_id_iep_versions_id_fk" FOREIGN KEY ("iep_version_id") REFERENCES "public"."iep_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_threads" ADD CONSTRAINT "messaging_threads_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging_threads" ADD CONSTRAINT "messaging_threads_created_by_person_id_users_id_fk" FOREIGN KEY ("created_by_person_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "messaging_message_reads_person_idx" ON "messaging_message_reads" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "messaging_thread_audience_resolutions_person_thread_idx" ON "messaging_thread_audience_resolutions" USING btree ("person_id","thread_id");--> statement-breakpoint
CREATE INDEX "messaging_messages_thread_created_idx" ON "messaging_messages" USING btree ("thread_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "messaging_threads_student_idx" ON "messaging_threads" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "messaging_threads_kind_idx" ON "messaging_threads" USING btree ("thread_kind");