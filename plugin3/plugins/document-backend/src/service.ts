/**
 * DocumentService — substrate-level operations on documents + their version
 * history. Doc-type plugins (pwn, iep, …) inject this via `documentServiceRef`
 * to create / version / advance their documents; surfaces inject it to read.
 *
 * Like matter/workflow this is unguarded substrate — read AUTHORIZATION
 * (document.read) is enforced by the consuming surface (load the principal's
 * edges + the document's state, then accessControl.canPerform). Audit is the
 * consumer's job via coreServices.auditor (no separate doc_audit table).
 */
import { asc, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import type { DrizzleClient } from "@keystone/backend-plugin-api";
import type {
  AddVersionInput,
  CreateDocumentInput,
  CreateSignatureRequirementInput,
  Document,
  DocumentModel,
  DocumentSignature,
  DocumentVersion,
  RevokeSignatureInput,
  SignatureAct,
  SignatureActKind,
  SignaturePosture,
  SignDocumentInput,
} from "@keystone/plugin-document-common";
import { documents, documentSignatureActs, documentSignatures, documentVersions } from "./schema.js";

export interface DocumentService {
  createDocument(input: CreateDocumentInput): Document;
  getDocument(id: string): Document | undefined;
  /** Batch get by id (ONE query) — preserves the input id order; misses are dropped. */
  getDocuments(ids: readonly string[]): readonly Document[];
  /** Documents for a matter, newest-updated first. */
  listDocumentsForMatter(matterId: string): readonly Document[];
  /** ONE query for a set of matters, grouped (avoids the per-matter N+1). */
  listDocumentsForMatters(matterIds: readonly string[]): ReadonlyMap<string, readonly Document[]>;
  listAllDocuments(): readonly Document[];
  updateDocumentState(documentId: string, state: string, at?: string): void;
  updateDocumentProfile(documentId: string, profile: Readonly<Record<string, unknown>>, at?: string): void;
  countDocuments(): number;
  /** Append a numbered snapshot (versionN = max+1) and bump the document's updatedAt. */
  addVersion(input: AddVersionInput): DocumentVersion;
  listVersionsForDocument(documentId: string): readonly DocumentVersion[];

  // ── document models (P6: content stops being a blob) ────────────────────────
  /**
   * Register the MODEL for a doc type (one owner per type — a second register
   * for the same type throws). From this moment every write of that type —
   * createDocument, updateDocumentProfile, each version snapshot's `profile` —
   * validates against the schema and THROWS on mismatch (a malformed legal
   * document must fail loudly at the write, never persist quietly). Types with
   * no model are untouched (prototyping mode for new types).
   */
  registerModel(model: DocumentModel): void;
  getModel(type: string): DocumentModel | undefined;
  listModels(): readonly DocumentModel[];

  // ── signatures (§300.321(a)(4)) — slots + an append-only acts record ────────
  /** Provision a signature slot (idempotent on (document,party,role)); returns its current view. */
  createSignatureRequirement(input: CreateSignatureRequirementInput): DocumentSignature;
  /**
   * APPEND a `signed` act bound to the document's HEAD version. Allowed when the
   * slot is open (never signed, or revoked) or its current signing is STALE
   * (covers a superseded version — re-signing is the §300.324 remedy). Returns
   * the slot's new current view; undefined when the slot doesn't exist or is
   * already validly signed (acts never mutate — a no-op, not an overwrite).
   */
  signDocument(input: SignDocumentInput): DocumentSignature | undefined;
  /**
   * APPEND a `revoked` act: the slot reads open again; the prior signed act
   * stays in the record forever. Undefined when there is no current signing to
   * revoke (or no such slot).
   */
  revokeSignature(input: RevokeSignatureInput): DocumentSignature | undefined;
  listSignaturesForDocument(documentId: string): readonly DocumentSignature[];
  /** ONE query for a set of documents, grouped by documentId (avoids the per-doc N+1). */
  listSignaturesForDocuments(documentIds: readonly string[]): ReadonlyMap<string, readonly DocumentSignature[]>;
  /** The document's full append-only signature record, oldest-first (the timeline read). */
  listSignatureActsForDocument(documentId: string): readonly SignatureAct[];
}

export function ensureDocumentTables(db: DrizzleClient): void {
  // No SQL FK clauses: matter_id points at another plugin's table (doc_matters)
  // whose creation order isn't guaranteed, and this drizzle/better-sqlite3 build
  // enforces foreign_keys. Referential integrity is the service's contract, as
  // with the other PRIMs. The plain columns + indexes are what we rely on.
  db.run(
    sql`CREATE TABLE IF NOT EXISTS doc_documents (
      id TEXT PRIMARY KEY,
      matter_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      profile TEXT NOT NULL DEFAULT '{}',
      state TEXT NOT NULL,
      source TEXT NOT NULL,
      author_party_id TEXT NOT NULL,
      preview_line TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_doc_documents_by_matter ON doc_documents (matter_id)`);
  db.run(
    sql`CREATE TABLE IF NOT EXISTS doc_versions (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      version_n INTEGER NOT NULL,
      snapshot TEXT NOT NULL,
      change_summary TEXT,
      created_by_party_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  );
  // UNIQUE (not just an index): version_n is computed max+1 per document. The
  // unique constraint makes a duplicate version_n fail LOUD (PK/constraint
  // error) rather than silently corrupt history if the substrate ever races.
  db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_doc_versions_by_document ON doc_versions (document_id, version_n)`);
  db.run(
    sql`CREATE TABLE IF NOT EXISTS doc_signatures (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      party_id TEXT NOT NULL,
      role TEXT NOT NULL,
      required_by TEXT
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_doc_signatures_by_document ON doc_signatures (document_id)`);
  db.run(
    sql`CREATE TABLE IF NOT EXISTS doc_signature_acts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_id TEXT NOT NULL,
      document_id TEXT NOT NULL,
      party_id TEXT NOT NULL,
      role TEXT NOT NULL,
      kind TEXT NOT NULL,
      posture TEXT,
      signature_blob TEXT,
      signed_version_n INTEGER,
      at TEXT NOT NULL
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_doc_signature_acts_by_document ON doc_signature_acts (document_id, id)`);
}

function nowIso(): string {
  return new Date().toISOString();
}

function rowToDocument(row: typeof documents.$inferSelect): Document {
  return {
    id: row.id,
    matterId: row.matterId,
    type: row.type,
    title: row.title,
    profile: (row.profile ?? {}) as Readonly<Record<string, unknown>>,
    state: row.state,
    source: row.source,
    authorPartyId: row.authorPartyId,
    previewLine: row.previewLine,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToVersion(row: typeof documentVersions.$inferSelect): DocumentVersion {
  return {
    id: row.id,
    documentId: row.documentId,
    versionN: row.versionN,
    snapshot: (row.snapshot ?? {}) as Readonly<Record<string, unknown>>,
    changeSummary: row.changeSummary,
    createdByPartyId: row.createdByPartyId,
    createdAt: row.createdAt,
  };
}

function asPosture(raw: string | null): SignaturePosture | null {
  return raw === "agree" || raw === "agree_with_exceptions" || raw === "disagree" ? raw : null;
}

function rowToAct(row: typeof documentSignatureActs.$inferSelect): SignatureAct {
  return {
    id: row.id,
    slotId: row.slotId,
    documentId: row.documentId,
    partyId: row.partyId,
    role: row.role,
    kind: (row.kind === "revoked" ? "revoked" : "signed") as SignatureActKind,
    posture: asPosture(row.posture),
    signatureBlob: row.signatureBlob,
    signedVersionN: row.signedVersionN ?? null,
    at: row.at,
  };
}

/**
 * A slot's CURRENT view = the slot + its LATEST act (acts are append-only; the
 * latest one wins). `stale` = the current signing covers a version below the
 * document's head — it no longer binds.
 */
function deriveSignature(
  slot: typeof documentSignatures.$inferSelect,
  latestAct: SignatureAct | undefined,
  headN: number | null,
): DocumentSignature {
  const base = {
    id: slot.id,
    documentId: slot.documentId,
    partyId: slot.partyId,
    role: slot.role,
    requiredBy: slot.requiredBy,
  };
  if (latestAct === undefined || latestAct.kind === "revoked") {
    return {
      ...base,
      signedAt: null,
      signatureBlob: null,
      posture: null,
      signedVersionN: null,
      stale: false,
      revokedAt: latestAct?.at ?? null,
    };
  }
  return {
    ...base,
    signedAt: latestAct.at,
    signatureBlob: latestAct.signatureBlob,
    posture: latestAct.posture,
    signedVersionN: latestAct.signedVersionN,
    // Stale = the act doesn't cover the head. A null-version act (signed before
    // any version existed) is treated stale once versions exist — defensive: it
    // can't prove WHAT it covered.
    stale: headN !== null && (latestAct.signedVersionN === null || latestAct.signedVersionN < headN),
    revokedAt: null,
  };
}

export function createDocumentService(
  db: DrizzleClient,
  // The model registry. The FACTORY passes its shared root-context map so every
  // plugin-scoped instance sees every registration; a direct construction (unit
  // tests) gets its own empty registry — no validation until a model is registered.
  models: Map<string, DocumentModel> = new Map(),
): DocumentService {
  /** Throw if `profile` violates the type's registered model (no model → pass). */
  function validateProfile(type: string, profile: unknown, where: string): void {
    const model = models.get(type);
    if (model === undefined) return;
    const result = model.profileSchema.safeParse(profile ?? {});
    if (!result.success) {
      throw new Error(`${where}: a "${type}" profile failed its registered document model — ${result.error?.message ?? "invalid"}`);
    }
  }

  /** The document's current HEAD version number, or null if it has no versions yet. */
  /** Latest act per SLOT for a set of documents — ONE query, grouped client-side. */
  function latestActsForDocuments(documentIds: readonly string[]): Map<string, SignatureAct> {
    const latest = new Map<string, SignatureAct>();
    if (documentIds.length === 0) return latest;
    const rows = db
      .select()
      .from(documentSignatureActs)
      .where(inArray(documentSignatureActs.documentId, [...documentIds]))
      .orderBy(asc(documentSignatureActs.id))
      .all();
    for (const row of rows) latest.set(row.slotId, rowToAct(row)); // ascending → last write wins
    return latest;
  }

  function latestActForSlot(slotId: string): SignatureAct | undefined {
    const row = db
      .select()
      .from(documentSignatureActs)
      .where(eq(documentSignatureActs.slotId, slotId))
      .orderBy(desc(documentSignatureActs.id))
      .limit(1)
      .get();
    return row === undefined ? undefined : rowToAct(row);
  }

  /** HEAD version per document — ONE grouped query (the staleness denominator). */
  function headVersionsFor(documentIds: readonly string[]): Map<string, number> {
    const out = new Map<string, number>();
    if (documentIds.length === 0) return out;
    const rows = db
      .select({ documentId: documentVersions.documentId, head: max(documentVersions.versionN) })
      .from(documentVersions)
      .where(inArray(documentVersions.documentId, [...documentIds]))
      .groupBy(documentVersions.documentId)
      .all();
    for (const r of rows) if (r.head !== null) out.set(r.documentId, r.head);
    return out;
  }

  function headVersionN(documentId: string): number | null {
    const result = db
      .select({ max: max(documentVersions.versionN) })
      .from(documentVersions)
      .where(eq(documentVersions.documentId, documentId))
      .get();
    return typeof result?.max === "number" ? result.max : null;
  }

  function nextVersionN(documentId: string): number {
    return (headVersionN(documentId) ?? 0) + 1;
  }

  return {
    createDocument(input) {
      validateProfile(input.type, input.profile ?? {}, `createDocument("${input.id}")`);
      const now = nowIso();
      const row = {
        id: input.id,
        matterId: input.matterId,
        type: input.type,
        title: input.title,
        profile: input.profile ?? {},
        state: input.state,
        source: input.source,
        authorPartyId: input.authorPartyId,
        previewLine: input.previewLine ?? "",
        createdAt: input.createdAt ?? now,
        updatedAt: input.updatedAt ?? now,
      };
      db.insert(documents).values(row).run();
      return rowToDocument(row);
    },

    getDocument(id) {
      const row = db.select().from(documents).where(eq(documents.id, id)).get();
      return row === undefined ? undefined : rowToDocument(row);
    },

    getDocuments(ids) {
      if (ids.length === 0) return [];
      const byId = new Map<string, Document>();
      for (const row of db.select().from(documents).where(inArray(documents.id, [...ids])).all()) {
        byId.set(row.id, rowToDocument(row));
      }
      // Preserve caller order; drop misses (e.g. a recipient row for a deleted doc).
      return ids.map((id) => byId.get(id)).filter((d): d is Document => d !== undefined);
    },

    listDocumentsForMatter(matterId) {
      return db
        .select()
        .from(documents)
        .where(eq(documents.matterId, matterId))
        .orderBy(desc(documents.updatedAt))
        .all()
        .map(rowToDocument);
    },

    listDocumentsForMatters(matterIds) {
      const out = new Map<string, Document[]>();
      for (const id of matterIds) out.set(id, []);
      if (matterIds.length === 0) return out;
      const rows = db
        .select()
        .from(documents)
        .where(inArray(documents.matterId, [...matterIds]))
        .orderBy(desc(documents.updatedAt))
        .all();
      for (const row of rows) {
        const doc = rowToDocument(row);
        out.get(doc.matterId)?.push(doc);
      }
      return out;
    },

    listAllDocuments() {
      return db.select().from(documents).orderBy(desc(documents.updatedAt)).all().map(rowToDocument);
    },

    updateDocumentState(documentId, state, at) {
      db.update(documents).set({ state, updatedAt: at ?? nowIso() }).where(eq(documents.id, documentId)).run();
    },

    updateDocumentProfile(documentId, profile, at) {
      const doc = db.select({ type: documents.type }).from(documents).where(eq(documents.id, documentId)).get();
      if (doc !== undefined) validateProfile(doc.type, profile, `updateDocumentProfile("${documentId}")`);
      db.update(documents).set({ profile, updatedAt: at ?? nowIso() }).where(eq(documents.id, documentId)).run();
    },

    countDocuments() {
      const row = db.select({ value: count() }).from(documents).get();
      return row?.value ?? 0;
    },

    addVersion(input) {
      // A version may never be orphaned: it numbers itself off the parent row
      // and (for modeled types) inherits its validation contract from the
      // parent's type — without the row, neither is decidable.
      const doc = db.select({ type: documents.type }).from(documents).where(eq(documents.id, input.documentId)).get();
      if (doc === undefined) {
        throw new Error(`addVersion("${input.documentId}"): document does not exist — a version cannot be orphaned`);
      }
      // A version snapshot is `{ title, profile }` by convention; for MODELED
      // types the snapshot's profile MUST be present (an empty body is a valid
      // draft — an ABSENT one is a malformed record) and valid — a version is
      // the legally signed artifact, the last place a malformed body may land.
      if (models.has(doc.type)) {
        const profile = (input.snapshot as Record<string, unknown>)["profile"];
        if (profile === undefined) {
          throw new Error(`addVersion("${input.documentId}"): a "${doc.type}" snapshot must carry its profile (the signable body)`);
        }
        validateProfile(doc.type, profile, `addVersion("${input.documentId}")`);
      }
      const now = input.at ?? nowIso();
      const next = nextVersionN(input.documentId);
      const row = {
        id: `${input.documentId}-v${String(next)}`,
        documentId: input.documentId,
        versionN: next,
        snapshot: input.snapshot,
        changeSummary: input.changeSummary ?? null,
        createdByPartyId: input.createdByPartyId,
        createdAt: now,
      };
      db.insert(documentVersions).values(row).run();
      db.update(documents).set({ updatedAt: now }).where(eq(documents.id, input.documentId)).run();
      return rowToVersion(row);
    },

    listVersionsForDocument(documentId) {
      return db
        .select()
        .from(documentVersions)
        .where(eq(documentVersions.documentId, documentId))
        .orderBy(asc(documentVersions.versionN))
        .all()
        .map(rowToVersion);
    },

    createSignatureRequirement(input) {
      const id = `${input.documentId}-${input.partyId}-${input.role}`;
      const existing = db.select().from(documentSignatures).where(eq(documentSignatures.id, id)).get();
      const slot = existing ?? {
        id,
        documentId: input.documentId,
        partyId: input.partyId,
        role: input.role,
        requiredBy: input.requiredBy ?? null,
      };
      if (existing === undefined) db.insert(documentSignatures).values(slot).run(); // idempotent
      return deriveSignature(slot, latestActForSlot(id), headVersionN(input.documentId));
    },

    signDocument(input) {
      const id = `${input.documentId}-${input.partyId}-${input.role}`;
      const slot = db.select().from(documentSignatures).where(eq(documentSignatures.id, id)).get();
      if (slot === undefined) return undefined; // no such slot
      // Bind to the snapshot in force RIGHT NOW (the document's HEAD version) —
      // the version the signer is committing to; a later edit appends a new
      // version this act won't cover (it goes stale).
      const headN = headVersionN(input.documentId);
      const current = deriveSignature(slot, latestActForSlot(id), headN);
      // APPEND-only one-shot: a VALIDLY signed slot can't be signed again (no
      // overwrite — undefined). Open (never signed / revoked) or STALE → a new
      // signed act is the lawful re-sign.
      if (current.signedAt !== null && !current.stale) return undefined;
      db.insert(documentSignatureActs)
        .values({
          slotId: id,
          documentId: input.documentId,
          partyId: input.partyId,
          role: input.role,
          kind: "signed",
          posture: input.posture,
          signatureBlob: input.signatureBlob ?? null,
          signedVersionN: headN,
          at: input.at ?? nowIso(),
        })
        .run();
      return deriveSignature(slot, latestActForSlot(id), headN);
    },

    revokeSignature(input) {
      const id = `${input.documentId}-${input.partyId}-${input.role}`;
      const slot = db.select().from(documentSignatures).where(eq(documentSignatures.id, id)).get();
      if (slot === undefined) return undefined;
      const latest = latestActForSlot(id);
      if (latest === undefined || latest.kind !== "signed") return undefined; // nothing to revoke
      db.insert(documentSignatureActs)
        .values({
          slotId: id,
          documentId: input.documentId,
          partyId: input.partyId,
          role: input.role,
          kind: "revoked",
          posture: null,
          signatureBlob: null,
          signedVersionN: null,
          at: input.at ?? nowIso(),
        })
        .run();
      return deriveSignature(slot, latestActForSlot(id), headVersionN(input.documentId));
    },

    listSignaturesForDocument(documentId) {
      const slots = db.select().from(documentSignatures).where(eq(documentSignatures.documentId, documentId)).all();
      const latestBySlot = latestActsForDocuments([documentId]);
      const headN = headVersionN(documentId);
      return slots.map((slot) => deriveSignature(slot, latestBySlot.get(slot.id), headN));
    },

    listSignaturesForDocuments(documentIds) {
      const out = new Map<string, DocumentSignature[]>();
      for (const id of documentIds) out.set(id, []);
      if (documentIds.length === 0) return out;
      const latestBySlot = latestActsForDocuments(documentIds);
      const heads = headVersionsFor(documentIds);
      for (const row of db.select().from(documentSignatures).where(inArray(documentSignatures.documentId, [...documentIds])).all()) {
        out.get(row.documentId)?.push(deriveSignature(row, latestBySlot.get(row.id), heads.get(row.documentId) ?? null));
      }
      return out;
    },

    listSignatureActsForDocument(documentId) {
      return db
        .select()
        .from(documentSignatureActs)
        .where(eq(documentSignatureActs.documentId, documentId))
        .orderBy(asc(documentSignatureActs.id))
        .all()
        .map(rowToAct);
    },

    registerModel(model) {
      const existing = models.get(model.id);
      if (existing !== undefined && existing !== model) {
        throw new Error(`registerModel: a model for doc type "${model.id}" is already registered — one owner per type`);
      }
      models.set(model.id, model);
    },

    getModel(type) {
      return models.get(type);
    },

    listModels() {
      return [...models.values()];
    },
  };
}
