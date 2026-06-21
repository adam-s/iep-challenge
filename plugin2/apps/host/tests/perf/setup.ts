/**
 * Shared setup for perf tests + benches. Spins up the full plugin
 * set against an in-memory SQLite db, optionally pads the
 * directory_edges table with N synthetic edges so we can sweep
 * canPerform / canRead / filterReadable across edge counts.
 */
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import {
  createTestHost,
  trackQueries,
  type TrackedDb,
  type HostInstance,
} from "@plugin/runtime";
import { accessControlApiRef, type AccessPrincipal } from "@plugin/core";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin from "@plugin/plugin-directory";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

export const PRINCIPAL = {
  ADMIN: { personId: "avery-singh", kind: "administrator" } as AccessPrincipal,
  CASEY: { personId: "casey-liu", kind: "case_manager" } as AccessPrincipal,
  PAT: { personId: "pat-rivera", kind: "family" } as AccessPrincipal,
} as const;

export const PREDICATES = [
  "directory.CASE_MANAGES",
  "directory.GUARDIAN_OF",
  "directory.TEACHES",
  "directory.IS_STUDENT",
] as const;

export interface PerfHost {
  readonly host: HostInstance;
  readonly tracked: TrackedDb;
   
  readonly edgeCount: number;
}

export async function bootHostWithEdges(extra: number): Promise<PerfHost> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const tracked = trackQueries(sqlite);
  const dbClient: BetterSQLite3Database = drizzle(tracked.client);

  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      documentPlugin,
      iepPlugin,
      directoryPlugin,
      workflowPlugin,
      pwnPlugin,
      messagesPlugin,
    ],
    dbClient,
  });

  
  if (extra > 0) {
    const insert = sqlite.prepare(
      `INSERT INTO directory_edges (id, predicate, person_id, student_id, start_at, end_at, granted_by) VALUES (?, ?, ?, ?, NULL, NULL, NULL)`,
    );
    sqlite.exec("BEGIN");
    for (let i = 0; i < extra; i += 1) {
      const predicate = PREDICATES[i % PREDICATES.length]!;
      insert.run(
        `synth-${String(i)}`,
        predicate,
        `person-${String(i)}`,
        `student-${String(i % 100)}`,
      );
    }
    sqlite.exec("COMMIT");
  }

  tracked.reset();

  return {
    host,
    tracked,
    edgeCount: extra + 6,
  };
}

export function getAc(host: HostInstance) {
  return host.apiRegistry.get(accessControlApiRef);
}
