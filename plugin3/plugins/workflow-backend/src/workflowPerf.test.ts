/**
 * Perf budget — the dev-tools perf reviewer on the workflow read paths. The
 * substrate is read across whole caseloads, so the two regressions that matter
 * are: a per-matter N+1 in the batch list, and a full-scan where an index
 * exists. `listWorkflowsForMatters` must stay ONE query (the indexed inArray),
 * never O(matters); the indexed single-matter read must not full-scan; and
 * countWorkflows must be a COUNT (not load-all-rows).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { QueryTracker } from "@keystone/dev-tools";
import { createWorkflowService, ensureWorkflowTables } from "./service.js";

function setup() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureWorkflowTables(db);
  const svc = createWorkflowService(db);
  // Seed several matters with multiple workflows each.
  for (let m = 0; m < 5; m++) {
    for (let w = 0; w < 3; w++) {
      svc.createWorkflow({
        id: `wf-${m}-${w}`,
        matterId: `m-${m}`,
        type: "pwn",
        machineId: "pwn.flow",
        state: "draft",
      });
    }
  }
  return { sqlite, svc };
}

describe("workflow perf budget", () => {
  it("listWorkflowsForMatters: ONE query for N matters, no N+1, no full scan", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    const map = svc.listWorkflowsForMatters(["m-0", "m-1", "m-2", "m-3", "m-4"]);
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();

    expect(map.size).toBe(5);
    expect(summary.n1Suspects).toHaveLength(0);
    expect(summary.total).toBe(1); // batch is a single indexed inArray, not O(matters)
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });

  it("listWorkflowsForMatter: one indexed read, no full scan", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    svc.listWorkflowsForMatter("m-2");
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();

    expect(summary.total).toBe(1);
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });

  it("listWorkflowsByTypeAndState: one read, backed by idx_workflows_by_state (no full scan)", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    svc.listWorkflowsByTypeAndState("pwn", "draft");
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();

    expect(summary.total).toBe(1);
    // The compliance-sweep path the module advertises — guards its index DDL.
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });

  it("countWorkflows: a single COUNT(*), never loads all rows", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    expect(svc.countWorkflows()).toBe(15);
    const summary = tracker.summary();
    tracker.stop();
    expect(summary.total).toBe(1);
    // total===1 holds for BOTH count(*) and load-all-rows-.length (one prepare
    // each), so it does NOT guard the implementation. Assert the SQL is a
    // COUNT(*) and is NOT a row-materializing `select *` — this is the only
    // assertion that fails if someone reverts to plugin2's .length count.
    expect(summary.byStatement.some((s) => /count\(\*\)/i.test(s.sql))).toBe(true);
    expect(summary.byStatement.some((s) => /select\s+\*/i.test(s.sql))).toBe(false);
  });
});
