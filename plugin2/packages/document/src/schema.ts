import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { matters } from "@plugin/matter";

export const documents = sqliteTable("doc_documents", {
  id: text("id").primaryKey(),
  matterId: text("matter_id")
    .notNull()
    .references(() => matters.id),
  type: text("type").notNull(),
  title: text("title").notNull(),
  profile: text("profile", { mode: "json" }).notNull().default("{}"),
  state: text("state").notNull(),
  source: text("source").notNull(),
  authorPartyId: text("author_party_id").notNull(),
  previewLine: text("preview_line").notNull().default(""),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const documentVersions = sqliteTable("doc_versions", {
  id: text("id").primaryKey(),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id),
  versionN: integer("version_n").notNull(),
  snapshot: text("snapshot", { mode: "json" }).notNull(),
  changeSummary: text("change_summary"),
  createdByPartyId: text("created_by_party_id").notNull(),
  createdAt: text("created_at").notNull(),
});

export const documentSignatures = sqliteTable("doc_signatures", {
  id: text("id").primaryKey(),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id),
  partyId: text("party_id").notNull(),
  role: text("role").notNull(),
  requiredBy: text("required_by"),
  signedAt: text("signed_at"),
  signatureBlob: text("signature_blob"),
  // §300.321 posture: agree / agree_with_exceptions / disagree.
  // Null on unsigned rows; null on legacy signed rows seeded before
  // posture existed (consumers treat null as "agree" by historical
  // convention but DON'T propagate null forward — every new sign
  // captures an explicit posture).
  posture: text("posture"),
});

export const documentAudit = sqliteTable("doc_audit", {
  recordId: text("record_id").primaryKey(),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id),
  matterId: text("matter_id")
    .notNull()
    .references(() => matters.id),
  pluginId: text("plugin_id").notNull(),
  eventId: text("event_id").notNull(),
  outcome: text("outcome").notNull(),
  actorPartyId: text("actor_party_id"),
  summary: text("summary").notNull().default(""),
  meta: text("meta", { mode: "json" }).notNull().default("{}"),
  at: text("at").notNull(),
});

export const documentDisclosures = sqliteTable("doc_disclosures", {
  recordId: text("record_id").primaryKey(),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id),
  matterId: text("matter_id")
    .notNull()
    .references(() => matters.id),
  studentId: text("student_id").notNull(),
  accessorPartyId: text("accessor_party_id").notNull(),
  accessorRole: text("accessor_role").notNull(),
  basis: text("basis").notNull(),
  consentDocumentId: text("consent_document_id"),
  meta: text("meta", { mode: "json" }).notNull().default("{}"),
  at: text("at").notNull(),
});

export const documentSchemaTables = [
  documents,
  documentVersions,
  documentSignatures,
  documentAudit,
  documentDisclosures,
] as const;
