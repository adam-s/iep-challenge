import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { matters as mattersTable } from "./schema.js";
import type { Matter } from "./types.js";

export interface CreateMatterInput {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly identifiers?: Readonly<Record<string, unknown>>;
}

function nowIso(): string {
  return new Date().toISOString();
}

function rowToMatter(row: typeof mattersTable.$inferSelect): Matter {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    identifiers: (row.identifiers ?? {}) as Readonly<Record<string, unknown>>,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class MatterApi {
  readonly #db: BetterSQLite3Database;

  constructor(db: BetterSQLite3Database) {
    this.#db = db;
  }

  createMatter(input: CreateMatterInput): Matter {
    const now = nowIso();
    const row = {
      id: input.id,
      type: input.type,
      title: input.title,
      identifiers: input.identifiers ?? {},
      createdAt: now,
      updatedAt: now,
    };
    this.#db.insert(mattersTable).values(row).run();
    return rowToMatter(row);
  }

  getMatter(id: string): Matter | undefined {
    const row = this.#db
      .select()
      .from(mattersTable)
      .where(eq(mattersTable.id, id))
      .get();
    return row === undefined ? undefined : rowToMatter(row);
  }

  listMatters(): readonly Matter[] {
    const rows = this.#db.select().from(mattersTable).all();
    return rows.map(rowToMatter);
  }

  countMatters(): number {
    return this.#db.select().from(mattersTable).all().length;
  }

  updateIdentifiers(
    id: string,
    next: Readonly<Record<string, unknown>>,
  ): Matter | undefined {
    const existing = this.getMatter(id);
    if (existing === undefined) return undefined;
    const now = nowIso();
    this.#db
      .update(mattersTable)
      .set({ identifiers: next, updatedAt: now })
      .where(eq(mattersTable.id, id))
      .run();
    return { ...existing, identifiers: next, updatedAt: now };
  }
}
