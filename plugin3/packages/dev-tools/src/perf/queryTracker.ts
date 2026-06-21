/**
 * The perf reviewer's core instrument: wrap a better-sqlite3 Database and
 * record every SQL statement it prepares (which is every Drizzle query, since
 * the driver prepares under the hood). From the log we get:
 *   - total ops (the "fewest operations" budget),
 *   - N+1 suspects (the same parameterized SQL run N times — the classic leak
 *     of a per-row query that should have been one IN(...)),
 *   - full-table-SCAN flags via EXPLAIN QUERY PLAN (the "queries optimized"
 *     check — a SCAN with no index is a candidate for an index).
 *
 * Usable two ways: as a CLI report (`keystone-dev perf`) and as a **test
 * utility** so perf invariants become assertions (plugin2's no-n-plus-one
 * discipline, generalized).
 */
import type BetterSqlite3 from "better-sqlite3";

type Database = BetterSqlite3.Database;
type Prepare = Database["prepare"];

/** Marks our wrapper so a second tracker on the same Database is detected, not silently chained. */
const PATCH_TAG = Symbol("keystone.queryTracker");

export interface QuerySummary {
  /** Total statements prepared (the operation count). */
  readonly total: number;
  /** Distinct SQL texts. */
  readonly distinct: number;
  /** Each distinct statement + how many times it ran, busiest first. */
  readonly byStatement: ReadonlyArray<{ sql: string; count: number }>;
  /** Statements run more than `n1Threshold` times — N+1 suspects. */
  readonly n1Suspects: ReadonlyArray<{ sql: string; count: number }>;
}

export interface ScanFinding {
  readonly sql: string;
  readonly plan: string;
  /** A full table scan with no index — a candidate for an index. */
  readonly fullScan: boolean;
}

export class QueryTracker {
  readonly #db: Database;
  /** The exact `prepare` we replaced, captured at start() so stop() restores it identically. */
  #original: Prepare | undefined;
  #log: string[] = [];

  constructor(db: Database) {
    this.#db = db;
  }

  /** Prepare without recording (uses the original whether or not we're patched). */
  #rawPrepare(sql: string): ReturnType<Prepare> {
    const orig = this.#original ?? this.#db.prepare;
    return orig.call(this.#db, sql) as ReturnType<Prepare>;
  }

  /** Begin recording (replaces `prepare` on this Database instance). */
  start(): this {
    if (this.#original !== undefined) return this;
    const current = this.#db.prepare as Prepare & { [PATCH_TAG]?: true };
    if (current[PATCH_TAG] === true) {
      throw new Error(
        "QueryTracker.start: another tracker is already active on this Database — stop it first",
      );
    }
    const original = this.#db.prepare;
    this.#original = original;
    const wrapper = ((sql: string) => {
      this.#log.push(sql);
      return original.call(this.#db, sql);
    }) as Prepare & { [PATCH_TAG]?: true };
    wrapper[PATCH_TAG] = true;
    this.#db.prepare = wrapper;
    return this;
  }

  /** Restore the original `prepare` exactly. */
  stop(): this {
    if (this.#original !== undefined) {
      this.#db.prepare = this.#original;
      this.#original = undefined;
    }
    return this;
  }

  reset(): this {
    this.#log = [];
    return this;
  }

  /** Run `fn` with tracking and return its query summary (always stops + resets cleanly). */
  static async measure(db: Database, fn: () => unknown | Promise<unknown>): Promise<QuerySummary> {
    const t = new QueryTracker(db).start();
    try {
      await fn();
      return t.summary();
    } finally {
      t.stop();
    }
  }

  summary(n1Threshold = 2): QuerySummary {
    const counts = new Map<string, number>();
    for (const sql of this.#log) counts.set(sql, (counts.get(sql) ?? 0) + 1);
    const byStatement = [...counts]
      .map(([sql, count]) => ({ sql, count }))
      .sort((a, b) => b.count - a.count);
    return {
      total: this.#log.length,
      distinct: counts.size,
      byStatement,
      n1Suspects: byStatement.filter((s) => s.count > n1Threshold),
    };
  }

  /** EXPLAIN QUERY PLAN every distinct SELECT seen; flag full scans (no index). */
  explainScans(): ScanFinding[] {
    const findings: ScanFinding[] = [];
    for (const sql of new Set(this.#log)) {
      if (!/^\s*select/i.test(sql)) continue;
      try {
        // EXPLAIN still binds the statement's `?` params before .all(); the
        // plan ignores the values, so any placeholders bind to null.
        const paramCount = (sql.match(/\?/g) ?? []).length;
        const stmt = this.#rawPrepare(`EXPLAIN QUERY PLAN ${sql}`);
        const all = stmt.all.bind(stmt) as (...params: unknown[]) => Array<{ detail: string }>;
        const rows = all(...new Array<unknown>(paramCount).fill(null));
        const plan = rows.map((r) => r.detail).join("; ");
        const usesIndex = /USING (COVERING )?INDEX|USING INTEGER PRIMARY KEY/i.test(plan);
        findings.push({ sql, plan, fullScan: /\bSCAN\b/i.test(plan) && !usesIndex });
      } catch {
        // statements that don't EXPLAIN cleanly are skipped
      }
    }
    return findings;
  }
}

export function trackQueries(db: Database): QueryTracker {
  return new QueryTracker(db).start();
}
