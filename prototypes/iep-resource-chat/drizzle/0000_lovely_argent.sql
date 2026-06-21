CREATE TYPE "public"."jurisdiction" AS ENUM('US', 'NY', 'MA', 'VA', 'LA', 'NC', 'UT', 'WA', 'CA', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."rights_status" AS ENUM('public-domain', 'government-work-check-required', 'copyright-check-required', 'link-only', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."source_authority_level" AS ENUM('federal-law', 'federal-regulation', 'federal-guidance', 'state-law', 'state-regulation', 'state-guidance', 'state-form', 'evidence-guide', 'framework', 'research', 'parent-resource', 'privacy', 'practitioner', 'challenge');--> statement-breakpoint
CREATE TABLE "chunks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" text NOT NULL,
	"page_id" uuid,
	"chunk_index" integer NOT NULL,
	"text" text NOT NULL,
	"heading_path" text[] DEFAULT '{}' NOT NULL,
	"citation_label" text NOT NULL,
	"token_estimate" integer,
	"embedding" vector(1536),
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" text NOT NULL,
	"page_number" integer,
	"heading" text,
	"text" text NOT NULL,
	"citation_label" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eval_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"expected_source_ids" text[] NOT NULL,
	"audience" text NOT NULL,
	"jurisdiction" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extracted_resources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"text" text NOT NULL,
	"page_start" integer,
	"page_end" integer,
	"evidence_level" text,
	"audience_tags" text[] DEFAULT '{}' NOT NULL,
	"topic_tags" text[] DEFAULT '{}' NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"publisher" text NOT NULL,
	"jurisdiction" "jurisdiction" NOT NULL,
	"authority_level" "source_authority_level" NOT NULL,
	"source_type" text NOT NULL,
	"rights_status" "rights_status" NOT NULL,
	"audiences" text[] NOT NULL,
	"topics" text[] NOT NULL,
	"summary" text NOT NULL,
	"date_hint" text,
	"ingest_priority" integer NOT NULL,
	"retrieved_at" timestamp with time zone,
	"checksum" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chunks" ADD CONSTRAINT "chunks_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chunks" ADD CONSTRAINT "chunks_page_id_document_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."document_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_pages" ADD CONSTRAINT "document_pages_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_resources" ADD CONSTRAINT "extracted_resources_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;