/**
 * Perf budget — the cross-caseload read paths must stay single indexed queries,
 * never per-matter N+1 or full scans, and countDocuments must be a COUNT(*).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { QueryTracker } from "@keystone/dev-tools";
import { createDocumentService, ensureDocumentTables } from "./service.js";

function setup() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureDocumentTables(db);
  const svc = createDocumentService(db);
  for (let m = 0; m < 5; m++) {
    for (let d = 0; d < 3; d++) {
      svc.createDocument({
        id: `d-${m}-${d}`,
        matterId: `m-${m}`,
        type: "pwn",
        title: "t",
        state: "draft",
        source: "composer",
        authorPartyId: "casey",
      });
    }
  }
  return { sqlite, svc };
}

describe("document perf budget", () => {
  it("listDocumentsForMatters: ONE indexed query for N matters, no N+1, no full scan", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    const map = svc.listDocumentsForMatters(["m-0", "m-1", "m-2", "m-3", "m-4"]);
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();
    expect(map.size).toBe(5);
    expect(summary.n1Suspects).toHaveLength(0);
    expect(summary.total).toBe(1);
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });

  it("countDocuments: a single COUNT(*), never loads all rows", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    expect(svc.countDocuments()).toBe(15);
    const summary = tracker.summary();
    tracker.stop();
    expect(summary.total).toBe(1);
    expect(summary.byStatement.some((s) => /count\(\*\)/i.test(s.sql))).toBe(true);
    expect(summary.byStatement.some((s) => /select\s+\*/i.test(s.sql))).toBe(false);
  });
});
