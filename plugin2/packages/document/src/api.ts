/**
 * Document API — the surface domain code calls.
 *
 * Per legal-dms-foundation.md three-tier layering:
 *   - Tier 1 (this package) provides the universal Document/Matter/
 *     Version/Signature/Audit operations.
 *   - Tier 2 (type plugins like pwn, iep, lesson) call these to
 *     create / version / sign / audit their documents.
 *   - Tier 3 (surface plugins like matter-workspace) call these
 *     to render documents (getDocument, listDocumentsForMatter,
 *     getAuditForMatter).
 *
 * The DocumentApi is bound once in boot.ts and held on the host's
 * cached instance. Plugins receive it (Tranche 9 onward) via
 * `ctx.documents` or via an ApiRef binding (TBD in 9b — for now
 * boot.ts exposes it directly on the CachedHost).
 *
 * Audit is NOT automatic on every write. `advanceState()` records an
 * audit row as part of the same state transition; the other write
 * operations (createDocument, updateDocumentState, updateDocumentProfile,
 * addVersion, createSignatureRequirement, signDocument) do NOT audit on
 * their own — callers that need an audit trail call `recordAudit()`
 * explicitly (or route the change through advanceState). `recordAudit`
 * is the single audit sink, replacing plugin/'s per-plugin log pattern.
 */

import { and, asc, desc, eq, inArray, isNull, max } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import {
  documents as documentsTable,
  documentAudit as documentAuditTable,
  documentDisclosures as documentDisclosuresTable,
  documentSignatures as documentSignaturesTable,
  documentVersions as documentVersionsTable,
} from "./schema.js";
import type {
  AuditRecord,
  DisclosureBasis,
  DisclosureRecord,
  Document,
  DocumentSignature,
  DocumentVersion,
} from "./types.js";
import type { DocumentTypeDefinition } from "./typeDefinition.js";
import type { DocumentRendererDefinition } from "./renderer.js";

type TypeDefinitionResolver = () => readonly DocumentTypeDefinition[];
type RendererResolver = () => readonly DocumentRendererDefinition[];

function nowIso(): string {
  return new Date().toISOString();
}

function rowToDocument(row: typeof documentsTable.$inferSelect): Document {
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

function rowToVersion(
  row: typeof documentVersionsTable.$inferSelect,
): DocumentVersion {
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

function rowToSignature(
  row: typeof documentSignaturesTable.$inferSelect,
): DocumentSignature {
  const raw = row.posture;
  const posture: DocumentSignature["posture"] =
    raw === "agree" || raw === "agree_with_exceptions" || raw === "disagree"
      ? raw
      : null;
  return {
    id: row.id,
    documentId: row.documentId,
    partyId: row.partyId,
    role: row.role,
    requiredBy: row.requiredBy,
    signedAt: row.signedAt,
    signatureBlob: row.signatureBlob,
    posture,
  };
}

function rowToAudit(
  row: typeof documentAuditTable.$inferSelect,
): AuditRecord {
  const outcome = row.outcome;
  if (outcome !== "begin" && outcome !== "success" && outcome !== "fail") {
    throw new Error(
      `documentAudit row ${row.recordId} has invalid outcome: ${outcome}`,
    );
  }
  return {
    recordId: row.recordId,
    documentId: row.documentId,
    matterId: row.matterId,
    pluginId: row.pluginId,
    eventId: row.eventId,
    outcome,
    actorPartyId: row.actorPartyId,
    summary: row.summary,
    meta: (row.meta ?? {}) as Readonly<Record<string, unknown>>,
    at: row.at,
  };
}

const DISCLOSURE_BASES = new Set<DisclosureBasis>([
  "legitimate_educational_interest",
  "parent_self_inspection",
  "student_self_inspection",
  "written_consent",
  "audit",
  "court_order",
  "transfer_lea",
  "medicaid_billing",
  "research",
  "correction",
]);

function rowToDisclosure(
  row: typeof documentDisclosuresTable.$inferSelect,
): DisclosureRecord {
  const basis = row.basis as DisclosureBasis;
  if (!DISCLOSURE_BASES.has(basis)) {
    throw new Error(
      `documentDisclosures row ${row.recordId} has invalid basis: ${row.basis}`,
    );
  }
  return {
    recordId: row.recordId,
    documentId: row.documentId,
    matterId: row.matterId,
    studentId: row.studentId,
    accessorPartyId: row.accessorPartyId,
    accessorRole: row.accessorRole,
    basis,
    consentDocumentId: row.consentDocumentId,
    meta: (row.meta ?? {}) as Readonly<Record<string, unknown>>,
    at: row.at,
  };
}

export interface CreateDocumentInput {
  readonly id: string;
  readonly matterId: string;
  readonly type: string;
  readonly title: string;
  readonly state: string;
  readonly source: string;
  readonly authorPartyId: string;
  readonly profile?: Readonly<Record<string, unknown>>;
  readonly previewLine?: string;
   
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface AddVersionInput {
  readonly documentId: string;
  readonly snapshot: Readonly<Record<string, unknown>>;
  readonly changeSummary?: string;
  readonly createdByPartyId: string;
  readonly at?: string;
}

export interface CreateSignatureRequirementInput {
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly requiredBy?: string;
}

export interface SignDocumentInput {
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly signatureBlob?: string;
  readonly at?: string;
  // §300.321 posture. Required for any new sign; omitted means
  // historical/legacy signature (test/seed paths only). The
  // surface gates ensure live callers always pass an explicit
  // value.
  readonly posture?: "agree" | "agree_with_exceptions" | "disagree";
}

export interface RecordAuditInput {
  readonly documentId: string;
  readonly matterId: string;
  readonly pluginId: string;
  readonly eventId: string;
  readonly outcome: "begin" | "success" | "fail";
  readonly actorPartyId?: string;
  readonly summary?: string;
  readonly meta?: Readonly<Record<string, unknown>>;
  readonly at?: string;
}

export interface RecordDisclosureInput {
  readonly documentId: string;
  readonly matterId: string;
  readonly studentId: string;
  readonly accessorPartyId: string;
  readonly accessorRole: string;
  readonly basis: import("./types.js").DisclosureBasis;
  readonly consentDocumentId?: string;
  readonly meta?: Readonly<Record<string, unknown>>;
  readonly at?: string;
}

export class DocumentApi {
  readonly #db: BetterSQLite3Database;
  #resolveTypeDefinitions: TypeDefinitionResolver = () => [];
  #resolveRenderers: RendererResolver = () => [];

  constructor(db: BetterSQLite3Database) {
    this.#db = db;
  }

  

  setTypeDefinitionResolver(resolver: TypeDefinitionResolver): void {
    this.#resolveTypeDefinitions = resolver;
  }

  listTypeDefinitions(): readonly DocumentTypeDefinition[] {
    return this.#resolveTypeDefinitions();
  }

  getTypeDefinition(id: string): DocumentTypeDefinition | undefined {
    return this.#resolveTypeDefinitions().find((def) => def.id === id);
  }

  

  setRendererResolver(resolver: RendererResolver): void {
    this.#resolveRenderers = resolver;
  }

  getRenderer(typeId: string): DocumentRendererDefinition | undefined {
    return this.#resolveRenderers().find((def) => def.typeId === typeId);
  }

  createDocument(input: CreateDocumentInput): Document {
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
    this.#db.insert(documentsTable).values(row).run();
    return rowToDocument(row);
  }

  getDocument(id: string): Document | undefined {
    const row = this.#db
      .select()
      .from(documentsTable)
      .where(eq(documentsTable.id, id))
      .get();
    return row === undefined ? undefined : rowToDocument(row);
  }

  listDocumentsForMatter(matterId: string): readonly Document[] {
    const rows = this.#db
      .select()
      .from(documentsTable)
      .where(eq(documentsTable.matterId, matterId))
      .orderBy(desc(documentsTable.updatedAt))
      .all();
    return rows.map(rowToDocument);
  }

  // Batch variant of listDocumentsForMatter — ONE query for a set of
  // matters, grouped by matterId. Used by cross-caseload surfaces
  // (matter list, deadlines) so they issue a single SELECT instead of
  // one-per-matter (an O(matters) N+1). Every requested matterId gets
  // an entry (empty array if it has no documents); within each bucket
  // documents stay in updatedAt-desc order, matching the per-matter
  // method. Callers pass a visible/caseload set, well within SQLite's
  // bound-variable limit; this is not chunked.
  listDocumentsForMatters(
    matterIds: readonly string[],
  ): ReadonlyMap<string, readonly Document[]> {
    const out = new Map<string, Document[]>();
    for (const id of matterIds) out.set(id, []);
    if (matterIds.length === 0) return out;
    const rows = this.#db
      .select()
      .from(documentsTable)
      .where(inArray(documentsTable.matterId, [...matterIds]))
      .orderBy(desc(documentsTable.updatedAt))
      .all();
    for (const row of rows) {
      const doc = rowToDocument(row);
      out.get(doc.matterId)?.push(doc);
    }
    return out;
  }

  // Cross-matter listing — used by plugins that need to bootstrap
  // paired entities (e.g., the PWN plugin's activate-time pairing
  // of workflow rows to existing PWN documents).
  listAllDocuments(): readonly Document[] {
    const rows = this.#db
      .select()
      .from(documentsTable)
      .orderBy(desc(documentsTable.updatedAt))
      .all();
    return rows.map(rowToDocument);
  }

  updateDocumentState(
    documentId: string,
    state: string,
    at?: string,
  ): void {
    const now = at ?? nowIso();
    this.#db
      .update(documentsTable)
      .set({ state, updatedAt: now })
      .where(eq(documentsTable.id, documentId))
      .run();
  }

  // Overwrites the live profile blob on a document. Callers that
  // need history should also call addVersion() to snapshot the prior
  // state — this method does not version on its own because some
  // edits (autosave drafts) are not version-worthy.
  updateDocumentProfile(
    documentId: string,
    profile: Readonly<Record<string, unknown>>,
    at?: string,
  ): void {
    const now = at ?? nowIso();
    this.#db
      .update(documentsTable)
      .set({ profile, updatedAt: now })
      .where(eq(documentsTable.id, documentId))
      .run();
  }

  addVersion(input: AddVersionInput): DocumentVersion {
    const now = input.at ?? nowIso();
    const next = this.#nextVersionN(input.documentId);
    const id = `${input.documentId}-v${String(next)}`;
    const row = {
      id,
      documentId: input.documentId,
      versionN: next,
      snapshot: input.snapshot,
      changeSummary: input.changeSummary ?? null,
      createdByPartyId: input.createdByPartyId,
      createdAt: now,
    };
    this.#db.insert(documentVersionsTable).values(row).run();
    
    this.#db
      .update(documentsTable)
      .set({ updatedAt: now })
      .where(eq(documentsTable.id, input.documentId))
      .run();
    return rowToVersion(row);
  }

  listVersionsForDocument(
    documentId: string,
  ): readonly DocumentVersion[] {
    const rows = this.#db
      .select()
      .from(documentVersionsTable)
      .where(eq(documentVersionsTable.documentId, documentId))
      .orderBy(asc(documentVersionsTable.versionN))
      .all();
    return rows.map(rowToVersion);
  }

  #nextVersionN(documentId: string): number {
    const result = this.#db
      .select({ max: max(documentVersionsTable.versionN) })
      .from(documentVersionsTable)
      .where(eq(documentVersionsTable.documentId, documentId))
      .get();
    const current = result?.max;
    return typeof current === "number" ? current + 1 : 1;
  }

  createSignatureRequirement(
    input: CreateSignatureRequirementInput,
  ): DocumentSignature {
    const id = `${input.documentId}-${input.partyId}-${input.role}`;
    const row = {
      id,
      documentId: input.documentId,
      partyId: input.partyId,
      role: input.role,
      requiredBy: input.requiredBy ?? null,
      signedAt: null,
      signatureBlob: null,
      posture: null,
    };
    this.#db.insert(documentSignaturesTable).values(row).run();
    return rowToSignature(row);
  }

  signDocument(input: SignDocumentInput): DocumentSignature | undefined {
    const id = `${input.documentId}-${input.partyId}-${input.role}`;
    const at = input.at ?? nowIso();
    // A §300.321 signature is a one-shot legal commitment. Encode the
    // source-state precondition (signedAt IS NULL) in the WHERE clause so a
    // replayed / double-submit / stale POST cannot silently overwrite a
    // committed posture+timestamp — and so the guard survives a TOCTOU race
    // (a JS "if already signed throw" would not). To change a recorded
    // posture, the document is voided and re-signed, not re-POSTed.
    const result = this.#db
      .update(documentSignaturesTable)
      .set({
        signedAt: at,
        signatureBlob: input.signatureBlob ?? null,
        posture: input.posture ?? null,
      })
      .where(
        and(
          eq(documentSignaturesTable.id, id),
          isNull(documentSignaturesTable.signedAt),
        ),
      )
      .run();
    const row = this.#db
      .select()
      .from(documentSignaturesTable)
      .where(eq(documentSignaturesTable.id, id))
      .get();
    if (result.changes === 0 && row !== undefined && row.signedAt !== null) {
      // The slot exists and was already committed — refuse the re-sign
      // rather than no-op silently (which would let the UI believe the new
      // posture took). A missing slot still returns undefined below.
      throw new Error(
        `signDocument: signature "${id}" is already committed (posture "${row.posture ?? "—"}", signed ${row.signedAt}); void the document to amend.`,
      );
    }
    return row === undefined ? undefined : rowToSignature(row);
  }

  listSignaturesForDocument(
    documentId: string,
  ): readonly DocumentSignature[] {
    const rows = this.#db
      .select()
      .from(documentSignaturesTable)
      .where(eq(documentSignaturesTable.documentId, documentId))
      .all();
    return rows.map(rowToSignature);
  }

  recordAudit(input: RecordAuditInput): AuditRecord {
    const recordId =
      "audit-" + Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
    const row = {
      recordId,
      documentId: input.documentId,
      matterId: input.matterId,
      pluginId: input.pluginId,
      eventId: input.eventId,
      outcome: input.outcome,
      actorPartyId: input.actorPartyId ?? null,
      summary: input.summary ?? "",
      meta: input.meta ?? {},
      at: input.at ?? nowIso(),
    };
    this.#db.insert(documentAuditTable).values(row).run();
    return rowToAudit({ ...row, outcome: row.outcome });
  }

  getAuditForDocument(documentId: string): readonly AuditRecord[] {
    const rows = this.#db
      .select()
      .from(documentAuditTable)
      .where(eq(documentAuditTable.documentId, documentId))
      .orderBy(desc(documentAuditTable.at))
      .all();
    return rows.map(rowToAudit);
  }

  getAuditForMatter(matterId: string): readonly AuditRecord[] {
    const rows = this.#db
      .select()
      .from(documentAuditTable)
      .where(eq(documentAuditTable.matterId, matterId))
      .orderBy(desc(documentAuditTable.at))
      .all();
    return rows.map(rowToAudit);
  }

   
  recordDisclosure(input: RecordDisclosureInput): DisclosureRecord {
    const recordId =
      "discl-" +
      Math.random().toString(36).slice(2, 14) +
      Date.now().toString(36);
    const row = {
      recordId,
      documentId: input.documentId,
      matterId: input.matterId,
      studentId: input.studentId,
      accessorPartyId: input.accessorPartyId,
      accessorRole: input.accessorRole,
      basis: input.basis,
      consentDocumentId: input.consentDocumentId ?? null,
      meta: input.meta ?? {},
      at: input.at ?? nowIso(),
    };
    this.#db.insert(documentDisclosuresTable).values(row).run();
    return rowToDisclosure(row);
  }

  listDisclosuresForStudent(studentId: string): readonly DisclosureRecord[] {
    const rows = this.#db
      .select()
      .from(documentDisclosuresTable)
      .where(eq(documentDisclosuresTable.studentId, studentId))
      .orderBy(desc(documentDisclosuresTable.at))
      .all();
    return rows.map(rowToDisclosure);
  }

  listDisclosuresForDocument(
    documentId: string,
  ): readonly DisclosureRecord[] {
    const rows = this.#db
      .select()
      .from(documentDisclosuresTable)
      .where(eq(documentDisclosuresTable.documentId, documentId))
      .orderBy(desc(documentDisclosuresTable.at))
      .all();
    return rows.map(rowToDisclosure);
  }

   
  advanceState(args: {
    readonly documentId: string;
    readonly matterId: string;
    readonly newState: string;
    readonly pluginId: string;
    readonly eventId: string;
    readonly actorPartyId?: string;
    readonly summary?: string;
    readonly meta?: Readonly<Record<string, unknown>>;
  }): { readonly state: string; readonly audit: AuditRecord } {
    const at = nowIso();
    this.updateDocumentState(args.documentId, args.newState, at);
    const audit = this.recordAudit({
      documentId: args.documentId,
      matterId: args.matterId,
      pluginId: args.pluginId,
      eventId: args.eventId,
      outcome: "success",
      ...(args.actorPartyId !== undefined
        ? { actorPartyId: args.actorPartyId }
        : {}),
      ...(args.summary !== undefined ? { summary: args.summary } : {}),
      ...(args.meta !== undefined ? { meta: args.meta } : {}),
      at,
    });
    return { state: args.newState, audit };
  }

  countDocuments(): number {
    const rows = this.#db.select().from(documentsTable).all();
    return rows.length;
  }
}
