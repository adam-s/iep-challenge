/**
 * MatterService — substrate-level CRUD on the `doc_matters` table. The matter is
 * the long-lived case; workflows + documents reference it by id. Read
 * AUTHORIZATION (matter.read) is enforced by the surfaces that consume this
 * service, not here — the substrate is unguarded by design (a plugin loads the
 * principal's edges and calls accessControl.canPerform(matterReadPolicy, …)).
 *
 * Exposed to other backends via `matterServiceRef` (in ./index.ts).
 */
import { count, eq, inArray, sql } from "drizzle-orm";
import type { DrizzleClient } from "@keystone/backend-plugin-api";
import type { CreateMatterInput, Matter } from "@keystone/plugin-matter-common";
import { matters } from "./schema.js";

export interface MatterService {
  createMatter(input: CreateMatterInput): Matter;
  getMatter(id: string): Matter | undefined;
  /** Batch point-lookup by id (one query, no per-row fan-out) — for caseload-style reads over a known id set. */
  getMatters(ids: readonly string[]): readonly Matter[];
  listMatters(): readonly Matter[];
  countMatters(): number;
  updateIdentifiers(id: string, next: Readonly<Record<string, unknown>>): Matter | undefined;
}

export function ensureMatterTables(db: DrizzleClient): void {
  db.run(
    sql`CREATE TABLE IF NOT EXISTS doc_matters (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      identifiers TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  );
}

function nowIso(): string {
  return new Date().toISOString();
}

function rowToMatter(row: typeof matters.$inferSelect): Matter {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    identifiers: (row.identifiers ?? {}) as Readonly<Record<string, unknown>>,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createMatterService(db: DrizzleClient): MatterService {
  return {
    createMatter(input) {
      const now = nowIso();
      const row = {
        id: input.id,
        type: input.type,
        title: input.title,
        identifiers: input.identifiers ?? {},
        createdAt: now,
        updatedAt: now,
      };
      db.insert(matters).values(row).run();
      return rowToMatter(row);
    },

    getMatter(id) {
      const row = db.select().from(matters).where(eq(matters.id, id)).get();
      return row === undefined ? undefined : rowToMatter(row);
    },

    getMatters(ids) {
      if (ids.length === 0) return [];
      return db
        .select()
        .from(matters)
        .where(inArray(matters.id, [...ids]))
        .all()
        .map(rowToMatter);
    },

    listMatters() {
      return db.select().from(matters).all().map(rowToMatter);
    },

    countMatters() {
      // COUNT(*), not load-all-rows-.length (plugin2's form, O(rows) in memory).
      const row = db.select({ value: count() }).from(matters).get();
      return row?.value ?? 0;
    },

    updateIdentifiers(id, next) {
      const existing = this.getMatter(id);
      if (existing === undefined) return undefined;
      const now = nowIso();
      db.update(matters).set({ identifiers: next, updatedAt: now }).where(eq(matters.id, id)).run();
      return { ...existing, identifiers: next, updatedAt: now };
    },
  };
}
