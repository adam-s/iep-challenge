/**
 * Perf budget — edge loading runs on every edge-gated access check, so it must
 * be a single indexed read, never a full scan or an N+1. `edgesForSubject` and
 * `hasEdge` each hit idx_directory_edges_by_subject.
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { QueryTracker } from "@keystone/dev-tools";
import { createDirectoryService, ensureDirectoryTables } from "./service.js";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";

function setup() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureDirectoryTables(db);
  const svc = createDirectoryService(db);
  // Several subjects, several edges each.
  for (let s = 0; s < 5; s++) {
    for (let o = 0; o < 4; o++) {
      svc.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: `person-${s}`, object: `m-${o}` });
    }
  }
  return { sqlite, svc };
}

describe("directory edge perf budget", () => {
  it("edgesForSubject: one indexed read, no N+1, no full scan", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    svc.edgesForSubject("person-2");
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();

    expect(summary.n1Suspects).toHaveLength(0);
    expect(summary.total).toBe(1);
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });

  it("hasEdge: one indexed read, no full scan", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    svc.hasEdge(DirectoryPredicate.CASE_MANAGES, "person-2", "m-1");
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();

    expect(summary.total).toBe(1);
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });
});
