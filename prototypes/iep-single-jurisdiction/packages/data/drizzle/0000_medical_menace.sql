CREATE TYPE "public"."edge_predicate" AS ENUM('HAS_ROLE', 'SCOPED_TO', 'GUARDIAN_OF', 'TEACHES', 'ENROLLED_IN', 'MEMBER_OF', 'PROVIDES_SERVICE_TO', 'CASE_MANAGES', 'HAS_ACTIVE_IEP', 'CONTAINS', 'RESPONSIBLE_FOR', 'MUST_BE_INFORMED_OF', 'OWNS', 'ESCALATES_TO', 'PROVES_NOTICE_FOR', 'EVIDENCES', 'ABOUT', 'AUTHORIZES', 'LIMITS', 'MAY_VIEW', 'MAY_MESSAGE_ABOUT', 'MAY_RETRIEVE');--> statement-breakpoint
CREATE TYPE "public"."node_kind" AS ENUM('person', 'student', 'org_unit', 'section', 'student_group', 'iep_version', 'goal', 'support', 'service_plan', 'task', 'evidence', 'communication_thread', 'consent_record', 'meeting');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('teacher', 'case_manager', 'specialist', 'administrator', 'guardian', 'auditor');--> statement-breakpoint
CREATE TYPE "public"."scope_kind" AS ENUM('district', 'school', 'section', 'group', 'student', 'iep_version');--> statement-breakpoint
CREATE TYPE "public"."source_basis" AS ENUM('sis', 'iep', 'manual', 'policy', 'consent', 'derived');--> statement-breakpoint
CREATE TABLE "schools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"district" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"given_name" text NOT NULL,
	"family_name" text NOT NULL,
	"dob" date,
	"grade" text,
	"school_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"given_name" text NOT NULL,
	"family_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "classrooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"school_id" uuid NOT NULL,
	"teacher_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"role" "role" NOT NULL,
	"scope_kind" "scope_kind" NOT NULL,
	"scope_id" uuid,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"source_basis" "source_basis" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "graph_edges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"predicate" "edge_predicate" NOT NULL,
	"subject_kind" "node_kind" NOT NULL,
	"subject_id" uuid NOT NULL,
	"object_kind" "node_kind" NOT NULL,
	"object_id" uuid NOT NULL,
	"scope_kind" "scope_kind",
	"scope_id" uuid,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"derived" boolean DEFAULT false NOT NULL,
	"source_basis" "source_basis" DEFAULT 'manual' NOT NULL,
	"source_ref" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_teacher_user_id_users_id_fk" FOREIGN KEY ("teacher_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_person_id_users_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "role_assignments_person_idx" ON "role_assignments" USING btree ("person_id","role");--> statement-breakpoint
CREATE INDEX "role_assignments_scope_idx" ON "role_assignments" USING btree ("scope_kind","scope_id");--> statement-breakpoint
CREATE INDEX "graph_edges_subject_idx" ON "graph_edges" USING btree ("predicate","subject_kind","subject_id");--> statement-breakpoint
CREATE INDEX "graph_edges_object_idx" ON "graph_edges" USING btree ("predicate","object_kind","object_id");--> statement-breakpoint
CREATE INDEX "graph_edges_scope_idx" ON "graph_edges" USING btree ("scope_kind","scope_id","predicate");