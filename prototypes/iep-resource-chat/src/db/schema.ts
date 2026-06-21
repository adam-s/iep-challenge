import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { EMBEDDING_DIMENSIONS } from "@/lib/embedding";

export const jurisdictionEnum = pgEnum("jurisdiction", [
  "US",
  "NY",
  "MA",
  "VA",
  "LA",
  "NC",
  "UT",
  "WA",
  "CA",
  "OTHER",
]);

export const sourceAuthorityEnum = pgEnum("source_authority_level", [
  "federal-law",
  "federal-regulation",
  "federal-guidance",
  "state-law",
  "state-regulation",
  "state-guidance",
  "state-form",
  "evidence-guide",
  "framework",
  "research",
  "parent-resource",
  "privacy",
  "practitioner",
  "challenge",
]);

export const rightsStatusEnum = pgEnum("rights_status", [
  "public-domain",
  "government-work-check-required",
  "copyright-check-required",
  "link-only",
  "unknown",
]);

export const sourcesTable = pgTable("sources", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  publisher: text("publisher").notNull(),
  jurisdiction: jurisdictionEnum("jurisdiction").notNull(),
  authorityLevel: sourceAuthorityEnum("authority_level").notNull(),
  sourceType: text("source_type").notNull(),
  rightsStatus: rightsStatusEnum("rights_status").notNull(),
  audiences: text("audiences").array().notNull(),
  topics: text("topics").array().notNull(),
  summary: text("summary").notNull(),
  dateHint: text("date_hint"),
  ingestPriority: integer("ingest_priority").notNull(),
  retrievedAt: timestamp("retrieved_at", { withTimezone: true }),
  checksum: text("checksum"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documentPagesTable = pgTable("document_pages", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceId: text("source_id")
    .notNull()
    .references(() => sourcesTable.id, { onDelete: "cascade" }),
  pageNumber: integer("page_number"),
  heading: text("heading"),
  text: text("text").notNull(),
  citationLabel: text("citation_label").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chunksTable = pgTable("chunks", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceId: text("source_id")
    .notNull()
    .references(() => sourcesTable.id, { onDelete: "cascade" }),
  pageId: uuid("page_id").references(() => documentPagesTable.id, {
    onDelete: "cascade",
  }),
  chunkIndex: integer("chunk_index").notNull(),
  text: text("text").notNull(),
  headingPath: text("heading_path").array().notNull().default([]),
  citationLabel: text("citation_label").notNull(),
  tokenEstimate: integer("token_estimate"),
  embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const extractedResourceTable = pgTable("extracted_resources", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceId: text("source_id")
    .notNull()
    .references(() => sourcesTable.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  text: text("text").notNull(),
  pageStart: integer("page_start"),
  pageEnd: integer("page_end"),
  evidenceLevel: text("evidence_level"),
  audienceTags: text("audience_tags").array().notNull().default([]),
  topicTags: text("topic_tags").array().notNull().default([]),
  verified: boolean("verified").notNull().default(false),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const evalQuestionsTable = pgTable("eval_questions", {
  id: uuid("id").defaultRandom().primaryKey(),
  question: text("question").notNull(),
  expectedSourceIds: text("expected_source_ids").array().notNull(),
  audience: text("audience").notNull(),
  jurisdiction: text("jurisdiction").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
