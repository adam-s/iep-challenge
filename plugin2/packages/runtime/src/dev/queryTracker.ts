/**
 * queryTracker — wrap a better-sqlite3 Database to count + time
 * every prepared-statement call. Dev / test only.
 *
 * Intercepts at the prepare-statement level (the lowest hot path
 * Drizzle ultimately routes through). Every `.all()` / `.run()` /
 * `.get()` / `.iterate()` on a wrapped statement increments a
 * counter and accumulates wall-clock duration. The original
 * results pass through unchanged.
 *
 * Used by:
 *   - Vitest bench files that want absolute query counts alongside
 *     timing data
 *   - The `no-n-plus-one.test.ts` invariant test that asserts a
 *     logical operation issues a constant number of SQL calls
 *     regardless of input size
 *   - Ad-hoc diagnostics — set `printOnReset: true` and the
 *     summary prints to stdout whenever `.reset()` is called
 *
 * Zero production use. The wrapper adds a function call per
 * prepare + per statement invocation; negligible for tests, not
 * something you'd want in a hot prod path.
 */
import type Database from "better-sqlite3";

type SqliteDb = Database.Database;
type SqliteStatement = Database.Statement;

export interface QueryRecord {
  readonly sql: string;
  readonly method: "run" | "all" | "get" | "iterate";
  readonly count: number;
  readonly totalMicros: number;
}

export interface QuerySummary {
   
  readonly totalCalls: number;
   
  readonly totalMicros: number;
   
  readonly byQuery: readonly QueryRecord[];
}

export interface TrackedDb {
   
  readonly client: SqliteDb;
   
  summary(): QuerySummary;
   
  reset(): void;
}

export function trackQueries(db: SqliteDb): TrackedDb {

  const records = new Map<string, { count: number; totalMicros: number; sql: string; method: QueryRecord["method"] }>();

  function recordCall(
    sql: string,
    method: QueryRecord["method"],
    micros: number,
  ): void {
    const key = `${method}::${sql}`;
    const existing = records.get(key);
    if (existing !== undefined) {
      existing.count += 1;
      existing.totalMicros += micros;
    } else {
      records.set(key, { count: 1, totalMicros: micros, sql, method });
    }
  }

  

  

  

  
  function forwardMethod<T extends object>(
    target: T,
    fn: (...a: unknown[]) => unknown,
    proxy: T,
  ): (...args: unknown[]) => unknown {
    return function (...args: unknown[]): unknown {
      const result = fn.apply(target, args);
      return result === target ? proxy : result;
    };
  }

  function wrapStatement(stmt: SqliteStatement, sql: string): SqliteStatement {

    const proxy: SqliteStatement = new Proxy(stmt, {
      get(target, prop, receiver) {
        if (
          prop === "run" ||
          prop === "all" ||
          prop === "get" ||
          prop === "iterate"
        ) {
          return function (...args: unknown[]): unknown {
            const start = performance.now();
            try {
              return (target[prop as "run"] as unknown as (
                ...a: unknown[]
              ) => unknown).apply(target, args);
            } finally {
              const micros = Math.round((performance.now() - start) * 1000);
              recordCall(sql, prop as QueryRecord["method"], micros);
            }
          };
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === "function"
          ? forwardMethod(target, value as (...a: unknown[]) => unknown, proxy)
          : value;
      },
    });
    return proxy;
  }

  
  const dbProxy: SqliteDb = new Proxy(db, {
    get(target, prop, receiver) {
      if (prop === "prepare") {
        return function (sql: string): SqliteStatement {
          const stmt = target.prepare(sql);
          return wrapStatement(stmt, sql);
        };
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function"
        ? forwardMethod(target, value as (...a: unknown[]) => unknown, dbProxy)
        : value;
    },
  });
  const client = dbProxy;

  return {
    client,
    summary(): QuerySummary {
      const byQuery = [...records.values()]
        .map((r): QueryRecord => ({
          sql: r.sql,
          method: r.method,
          count: r.count,
          totalMicros: r.totalMicros,
        }))
        .sort((a, b) => b.totalMicros - a.totalMicros);
      const totalCalls = byQuery.reduce((n, r) => n + r.count, 0);
      const totalMicros = byQuery.reduce((n, r) => n + r.totalMicros, 0);
      return { totalCalls, totalMicros, byQuery };
    },
    reset(): void {
      records.clear();
    },
  };
}

export function formatQuerySummary(s: QuerySummary, topN = 10): string {
  const lines: string[] = [];
  lines.push(
    `${String(s.totalCalls)} prepared-statement call(s), ${(s.totalMicros / 1000).toFixed(2)}ms total`,
  );
  const top = s.byQuery.slice(0, topN);
  for (const r of top) {
    const ms = (r.totalMicros / 1000).toFixed(2);
    const avg = (r.totalMicros / r.count / 1000).toFixed(3);
    const sqlOneLine = r.sql.replace(/\s+/g, " ").slice(0, 100);
    lines.push(`  ${r.method.padEnd(8)} ×${String(r.count).padStart(4)}  ${ms.padStart(7)}ms  avg ${avg}ms   ${sqlOneLine}`);
  }
  if (s.byQuery.length > topN) {
    lines.push(`  … and ${String(s.byQuery.length - topN)} more`);
  }
  return lines.join("\n");
}
