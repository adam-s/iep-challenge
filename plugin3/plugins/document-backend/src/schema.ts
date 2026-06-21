/**
 * The document substrate tables. `doc_documents` is the live record (profile =
 * the current body blob; state = lifecycle); `doc_versions` is the append-only
 * history (one snapshot per version, numbered per document). Faithful to
 * plugin2; the audit/disclosures tables are deferred. `doc_signatures` is here —
 * the iep signing flow (§300.321(a)(4)) needs it.
 *
 * matter_id / document_id are plain columns here (no drizzle `.references()`):
 * the FK is expressed in the raw DDL (ensureDocumentTables) for documentation,
 * and SQLite FK enforcement is off — so this package needn't depend on
 * matter-backend just to name a table object.
 */
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const documents = sqliteTable("doc_documents", {
  id: text("id").primaryKey(),
  matterId: text("matter_id").notNull(),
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
  documentId: text("document_id").notNull(),
  versionN: integer("version_n").notNull(),
  snapshot: text("snapshot", { mode: "json" }).notNull(),
  changeSummary: text("change_summary"),
  createdByPartyId: text("created_by_party_id").notNull(),
  createdAt: text("created_at").notNull(),
});

/**
 * A signature SLOT — the §300.321(a)(4) requirement only ("the parent must
 * sign"). Whether/how it is currently signed is DERIVED from the latest act in
 * doc_signature_acts; the slot row itself never mutates once provisioned.
 */
export const documentSignatures = sqliteTable("doc_signatures", {
  id: text("id").primaryKey(),
  documentId: text("document_id").notNull(),
  partyId: text("party_id").notNull(),
  role: text("role").notNull(),
  requiredBy: text("required_by"),
});

/**
 * Signature ACTS — the append-only legal record. Every signing and every
 * revocation is a NEW row; nothing here is ever updated or deleted, so history
 * cannot rewrite (a re-sign after an amendment is a second `signed` act; the
 * earlier act remains, bound to the version it covered). The slot's current
 * state = its latest act.
 */
export const documentSignatureActs = sqliteTable("doc_signature_acts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slotId: text("slot_id").notNull(),
  documentId: text("document_id").notNull(),
  partyId: text("party_id").notNull(),
  role: text("role").notNull(),
  /** "signed" | "revoked" */
  kind: text("kind").notNull(),
  posture: text("posture"),
  signatureBlob: text("signature_blob"),
  // The version (doc_versions.version_n) in force when a `signed` act was made —
  // the exact snapshot it legally covers (ESIGN §7001(d) / UETA §12). A later
  // edit appends a NEW version this act does NOT cover (the act goes STALE).
  signedVersionN: integer("signed_version_n"),
  at: text("at").notNull(),
});

export const documentSchemaTables = [documents, documentVersions, documentSignatures, documentSignatureActs] as const;
