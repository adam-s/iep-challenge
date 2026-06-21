/**
 * Perf budget for the aggregator SPINE. The load-bearing invariant of a caseload
 * is that its query cost does NOT grow with the number of students — the spine
 * must read in batch (one edge load + one matter batch-get), never one query per
 * row. We prove it by assembling a 4-student caseload and a 24-student one and
 * asserting the tracked query count is IDENTICAL and small, with no N+1 suspects.
 * (Contributors read in batch too — listWorkflowsForMatters — covered by their
 * own plugins; here a zero-query fake isolates the spine.)
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { QueryTracker } from "@keystone/dev-tools";
import { evaluate, type AccessControlService, type Principal } from "@keystone/backend-plugin-api";
import { createMatterService, ensureMatterTables } from "@keystone/plugin-matter-backend";
import { createDirectoryService, ensureDirectoryTables } from "@keystone/plugin-directory-backend";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { assembleCaseload } from "./service.js";

const casey: Principal = { id: "casey", kind: "case_manager" };

function trackedQueryCount(students: number) {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureMatterTables(db);
  ensureDirectoryTables(db);
  const matter = createMatterService(db);
  const directory = createDirectoryService(db);
  const accessControl: AccessControlService = {
    canPerform: (p, t, principal, edges) => evaluate(p, { principal, target: t, ...(edges !== undefined ? { edges } : {}) }),
  };
  for (let i = 0; i < students; i++) {
    const id = `m-${i}`;
    matter.createMatter({ id, type: "iep", title: `Student ${String(i).padStart(2, "0")}` });
    directory.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: id });
  }

  const tracker = new QueryTracker(sqlite).start();
  const rows = assembleCaseload({ matter, directory, accessControl, contributors: [] }, casey);
  const summary = tracker.summary();
  tracker.stop();
  expect(rows).toHaveLength(students);
  return summary;
}

describe("caseload spine perf budget", () => {
  it("query count is independent of caseload size, no N+1", () => {
    const small = trackedQueryCount(4);
    const large = trackedQueryCount(24);

    expect(small.n1Suspects).toHaveLength(0);
    expect(large.n1Suspects).toHaveLength(0);
    // The 6× larger caseload runs the SAME number of queries — proof of batching.
    expect(large.total).toBe(small.total);
    // And that count is tiny (edge load + matter batch-get).
    expect(small.total).toBeLessThanOrEqual(2);
  });
});
