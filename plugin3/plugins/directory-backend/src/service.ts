/**
 * DirectoryService — the production edge SOURCE behind the rights `edge()`
 * predicate. A downstream plugin enforcing an edge-gated policy injects this,
 * loads the principal's ACTIVE edges, and hands them to
 * `accessControl.canPerform(policy, target, principal, edges)`.
 *
 * The temporal filter is FERPA-load-bearing: `edgesForSubject`/`hasEdge` return
 * only edges active at the evaluation instant — an edge whose `endAt` has passed
 * (a revoked guardianship) or whose `startAt` is in the future is excluded, so it
 * can never grant. Revocation = `endEdge` stamps `endAt`.
 */
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import type { DrizzleClient, Edge } from "@keystone/backend-plugin-api";
import type { AddEdgeInput, DirectoryEdge, Person, PersonDraft, PersonPage, PersonPatch, RelationshipAttributes } from "@keystone/plugin-directory-common";
import { directoryEdges, directoryPeople } from "./schema.js";

export interface DirectoryService {
  /** ACTIVE edges (at `at`, default now) where subject = `subjectId` — the set to hand the evaluator. */
  edgesForSubject(subjectId: string, at?: string): ReadonlyArray<Edge>;
  /** ACTIVE edges where object = `objectId` (e.g. everyone related to a matter — its members). */
  edgesForObject(objectId: string, at?: string): ReadonlyArray<Edge>;
  /** ACTIVE edges to `objectId` as FULL rows (temporal + attributes) — for surfaces that render the relationship, not just gate on it. */
  relationshipsForObject(objectId: string, at?: string): readonly DirectoryEdge[];
  /** Whether an ACTIVE `predicate(subjectId, objectId)` edge exists at `at` (default now). */
  hasEdge(predicate: string, subjectId: string, objectId: string, at?: string): boolean;
  /** Grant an edge; returns the stored row. */
  addEdge(input: AddEdgeInput): DirectoryEdge;
  /** Revoke: stamp `endAt` on matching still-active edges; returns how many were ended. */
  endEdge(predicate: string, subjectId: string, objectId: string, atTime?: string): number;
  /** End ONE edge by row id (sync reconciliation: a source ends ITS row without
   *  touching a same-triple manual edge); true if it was still active. */
  endEdgeById(id: string, atTime?: string): boolean;
  /** MERGE `attributes` into matching ACTIVE edges (the editable relationship detail); returns how many changed. */
  updateEdgeAttributes(predicate: string, subjectId: string, objectId: string, attributes: RelationshipAttributes, atTime?: string): number;

  // ── People (the person registry) ──
  /** One name-ordered page of people (`page` is 1-based) + the total count. */
  listPeople(page: number, pageSize: number): PersonPage;
  /** All ACTIVE people of one kind, name-ordered — e.g. family people as guardian candidates. */
  listActivePeopleByKind(kind: string): readonly Person[];
  /** A single person by id (or undefined). */
  getPerson(id: string): Person | undefined;
  /** Batch name-resolution by id — for surfaces that render edge subjects as names. */
  getPeople(ids: readonly string[]): readonly Person[];
  /** Create a person; `id` generated when omitted, `active` defaults true. */
  createPerson(draft: PersonDraft): Person;
  /** Patch a person (incl. `active` for soft delete); undefined if absent. */
  updatePerson(id: string, patch: PersonPatch): Person | undefined;

  // ── Provenance (the interop seam) ──
  /** The source-owned person for (source, externalId) — how a sync matches ITS rows (never manual ones). */
  findPersonByExternalId(source: string, externalId: string): Person | undefined;
  /** All ACTIVE edges owned by a source — the reconcile set (sync soft-ends the vanished ones). */
  listActiveEdgesBySource(source: string, at?: string): readonly DirectoryEdge[];
}

export function ensureDirectoryTables(db: DrizzleClient): void {
  db.run(
    sql`CREATE TABLE IF NOT EXISTS directory_edges (
      id TEXT PRIMARY KEY,
      predicate TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      object_id TEXT NOT NULL,
      start_at TEXT,
      end_at TEXT,
      granted_by TEXT,
      attributes TEXT NOT NULL DEFAULT '{}',
      source TEXT NOT NULL DEFAULT 'manual',
      external_id TEXT,
      synced_at TEXT
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_directory_edges_by_subject ON directory_edges (subject_id, predicate)`);
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_directory_edges_by_object ON directory_edges (object_id, predicate)`);
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_directory_edges_by_source ON directory_edges (source)`);
  db.run(
    sql`CREATE TABLE IF NOT EXISTS directory_people (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      kind TEXT NOT NULL,
      email TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      external_id TEXT,
      synced_at TEXT
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_directory_people_by_name ON directory_people (display_name)`);
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_directory_people_by_external ON directory_people (source, external_id)`);
}

function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Canonicalize a timestamp to `Date.toISOString()` form (UTC, millis, `Z`).
 * isActive compares timestamps LEXICALLY, which equals chronological order only
 * for same-format strings — so every stored bound and every query `at` is forced
 * through this on write/read. A differently-formatted caller value (offset form,
 * no millis) would otherwise mis-sort and could make an expired edge read active
 * (fail-OPEN). Throws on an unparseable timestamp (fail-closed, loud).
 */
function canonicalizeTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error(`directory: invalid timestamp "${value}"`);
  return d.toISOString();
}

/** Active at `at` iff started (or open start) AND not yet ended (or open end). */
function isActive(row: { startAt: string | null; endAt: string | null }, at: string): boolean {
  if (row.startAt !== null && row.startAt > at) return false; // not started yet
  if (row.endAt !== null && row.endAt <= at) return false; // already ended (>= end → inactive)
  return true;
}

/** Parse the stored attributes JSON; tolerate malformed/legacy rows as empty. */
function parseAttributes(value: string | null): RelationshipAttributes {
  if (value === null || value === "") return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === "object" && parsed !== null ? (parsed as RelationshipAttributes) : {};
  } catch {
    return {};
  }
}

function rowToEdge(row: typeof directoryEdges.$inferSelect): DirectoryEdge {
  return {
    id: row.id,
    predicate: row.predicate,
    subject: row.subjectId,
    object: row.objectId,
    startAt: row.startAt,
    endAt: row.endAt,
    grantedBy: row.grantedBy,
    attributes: parseAttributes(row.attributes),
    source: row.source as DirectoryEdge["source"],
    externalId: row.externalId,
    syncedAt: row.syncedAt,
  };
}

function rowToPerson(row: typeof directoryPeople.$inferSelect): Person {
  return {
    id: row.id,
    displayName: row.displayName,
    kind: row.kind as Person["kind"],
    email: row.email,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    source: row.source as Person["source"],
    externalId: row.externalId,
    syncedAt: row.syncedAt,
  };
}

export function createDirectoryService(db: DrizzleClient): DirectoryService {
  return {
    edgesForSubject(subjectId, at = nowIso()) {
      // One indexed read (idx_directory_edges_by_subject), then filter active in
      // JS over a person-bounded set. Project to the rights Edge triple.
      const t = canonicalizeTime(at);
      return db
        .select()
        .from(directoryEdges)
        .where(eq(directoryEdges.subjectId, subjectId))
        .all()
        .filter((row) => isActive(row, t))
        .map((row) => ({ predicate: row.predicate, subject: row.subjectId, object: row.objectId }));
    },

    edgesForObject(objectId, at = nowIso()) {
      const t = canonicalizeTime(at);
      return db
        .select()
        .from(directoryEdges)
        .where(eq(directoryEdges.objectId, objectId))
        .all()
        .filter((row) => isActive(row, t))
        .map((row) => ({ predicate: row.predicate, subject: row.subjectId, object: row.objectId }));
    },

    relationshipsForObject(objectId, at = nowIso()) {
      const t = canonicalizeTime(at);
      return db
        .select()
        .from(directoryEdges)
        .where(eq(directoryEdges.objectId, objectId))
        .all()
        .filter((row) => isActive(row, t))
        .map(rowToEdge);
    },

    hasEdge(predicate, subjectId, objectId, at = nowIso()) {
      const t = canonicalizeTime(at);
      return db
        .select()
        .from(directoryEdges)
        .where(
          and(
            eq(directoryEdges.subjectId, subjectId),
            eq(directoryEdges.predicate, predicate),
            eq(directoryEdges.objectId, objectId),
          ),
        )
        .all()
        .some((row) => isActive(row, t));
    },

    addEdge(input) {
      // Normalize stored bounds so the lexical isActive comparison is sound.
      const row = {
        id: input.id ?? randomUUID(),
        predicate: input.predicate,
        subjectId: input.subject,
        objectId: input.object,
        startAt: input.startAt !== undefined ? canonicalizeTime(input.startAt) : null,
        endAt: input.endAt !== undefined ? canonicalizeTime(input.endAt) : null,
        grantedBy: input.grantedBy ?? null,
        attributes: JSON.stringify(input.attributes ?? {}),
        source: input.source ?? "manual",
        externalId: input.externalId ?? null,
        syncedAt: input.syncedAt ?? null,
      };
      db.insert(directoryEdges).values(row).run();
      return rowToEdge(row);
    },

    endEdge(predicate, subjectId, objectId, atTime = nowIso()) {
      const at = canonicalizeTime(atTime);
      // Only end edges still active at `at` (open end, or end after `at`) so
      // re-revoking is idempotent and we never move an existing end_at. The
      // UPDATE has no LIMIT: it ends ALL matching active edges (a surviving
      // duplicate would keep granting — a fail-open).
      const r = db
        .update(directoryEdges)
        .set({ endAt: at })
        .where(
          and(
            eq(directoryEdges.subjectId, subjectId),
            eq(directoryEdges.predicate, predicate),
            eq(directoryEdges.objectId, objectId),
            sql`(${directoryEdges.endAt} IS NULL OR ${directoryEdges.endAt} > ${at})`,
          ),
        )
        .run();
      return r.changes;
    },

    endEdgeById(id, atTime = nowIso()) {
      const at = canonicalizeTime(atTime);
      const r = db
        .update(directoryEdges)
        .set({ endAt: at })
        .where(and(eq(directoryEdges.id, id), sql`(${directoryEdges.endAt} IS NULL OR ${directoryEdges.endAt} > ${at})`))
        .run();
      return r.changes > 0;
    },

    updateEdgeAttributes(predicate, subjectId, objectId, attributes, atTime = nowIso()) {
      const at = canonicalizeTime(atTime);
      const rows = db
        .select()
        .from(directoryEdges)
        .where(and(eq(directoryEdges.subjectId, subjectId), eq(directoryEdges.predicate, predicate), eq(directoryEdges.objectId, objectId)))
        .all()
        .filter((row) => isActive(row, at));
      let changed = 0;
      for (const row of rows) {
        // MERGE (patch), so updating one field doesn't drop the others.
        const merged = { ...parseAttributes(row.attributes), ...attributes };
        db.update(directoryEdges).set({ attributes: JSON.stringify(merged) }).where(eq(directoryEdges.id, row.id)).run();
        changed++;
      }
      return changed;
    },

    // ── People ──
    listPeople(page, pageSize) {
      const safePage = Math.max(1, Math.floor(page));
      const safeSize = Math.max(1, Math.floor(pageSize));
      const total = db.select({ value: count() }).from(directoryPeople).get()?.value ?? 0;
      const people = db
        .select()
        .from(directoryPeople)
        .orderBy(asc(directoryPeople.displayName))
        .limit(safeSize)
        .offset((safePage - 1) * safeSize)
        .all()
        .map(rowToPerson);
      return { people, total };
    },

    listActivePeopleByKind(kind) {
      return db
        .select()
        .from(directoryPeople)
        .where(and(eq(directoryPeople.kind, kind), eq(directoryPeople.active, true)))
        .orderBy(asc(directoryPeople.displayName))
        .all()
        .map(rowToPerson);
    },

    getPerson(id) {
      const row = db.select().from(directoryPeople).where(eq(directoryPeople.id, id)).get();
      return row === undefined ? undefined : rowToPerson(row);
    },

    getPeople(ids) {
      if (ids.length === 0) return [];
      return db
        .select()
        .from(directoryPeople)
        .where(inArray(directoryPeople.id, [...ids]))
        .all()
        .map(rowToPerson);
    },

    createPerson(draft) {
      const now = nowIso();
      const row = {
        id: draft.id ?? randomUUID(),
        displayName: draft.displayName,
        kind: draft.kind,
        email: draft.email ?? null,
        active: draft.active ?? true,
        createdAt: now,
        updatedAt: now,
        source: draft.source ?? ("manual" as const),
        externalId: draft.externalId ?? null,
        syncedAt: draft.syncedAt ?? null,
      };
      db.insert(directoryPeople).values(row).run();
      return rowToPerson(row);
    },

    updatePerson(id, patch) {
      const existing = this.getPerson(id);
      if (existing === undefined) return undefined;
      const next: Person = {
        ...existing,
        ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
        ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
        ...(patch.email !== undefined ? { email: patch.email } : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
        ...(patch.syncedAt !== undefined ? { syncedAt: patch.syncedAt } : {}),
        updatedAt: nowIso(),
      };
      db.update(directoryPeople)
        .set({
          displayName: next.displayName,
          kind: next.kind,
          email: next.email,
          active: next.active,
          syncedAt: next.syncedAt,
          updatedAt: next.updatedAt,
        })
        .where(eq(directoryPeople.id, id))
        .run();
      return next;
    },

    // ── provenance (the interop seam) ──
    findPersonByExternalId(source, externalId) {
      const row = db
        .select()
        .from(directoryPeople)
        .where(and(eq(directoryPeople.source, source), eq(directoryPeople.externalId, externalId)))
        .get();
      return row === undefined ? undefined : rowToPerson(row);
    },

    listActiveEdgesBySource(source, at = nowIso()) {
      const t = canonicalizeTime(at);
      return db
        .select()
        .from(directoryEdges)
        .where(eq(directoryEdges.source, source))
        .all()
        .filter((row) => isActive(row, t))
        .map(rowToEdge);
    },
  };
}
