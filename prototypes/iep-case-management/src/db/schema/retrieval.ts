import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { tenants } from "./identity";
import { nodeKindEnum, privacyTierEnum } from "./enums";

/**
 * Hybrid-retrieval chunk store. Declared for schema honesty with the design doc;
 * v1 does not populate embeddings or run retrieval. Migration must enable the
 * `vector` extension before this table is created (handled in 0000 migration).
 */
export const searchChunks = pgTable(
  "search_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    corpus: text("corpus").notNull(),
    entityKind: nodeKindEnum("entity_kind").notNull(),
    entityId: uuid("entity_id").notNull(),
    studentId: uuid("student_id"),
    iepVersionId: uuid("iep_version_id"),
    visibilityClass: privacyTierEnum("visibility_class").notNull(),
    text: text("text").notNull(),
    embedding: vector("embedding", { dimensions: 1536 }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    sourceDocumentId: text("source_document_id"),
    sourceSpan: text("source_span"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("search_chunks_tenant_corpus_idx").on(table.tenantId, table.corpus),
    index("search_chunks_entity_idx").on(table.entityKind, table.entityId),
    index("search_chunks_student_idx").on(table.studentId),
  ],
);
