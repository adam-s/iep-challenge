/**
 * Perf budget — the dev-tools perf reviewer applied to real plugin queries.
 * Guards against regressions: a greet/status must stay within a small query
 * budget, never N+1, and never full-scan a table (every read is a PK lookup).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import { QueryTracker } from "@keystone/dev-tools";
import { FlowStore } from "@keystone/state-machine";
import {
  evaluate,
  type AccessControlService,
  type AuditorService,
  type DeadlinesService,
  type Principal,
} from "@keystone/backend-plugin-api";
import { createHelloRouter } from "./router.js";

const staff: Principal = { id: "casey", kind: "case_manager" };

function setup() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  db.run(
    sql`CREATE TABLE hello_greetings (principal_id TEXT PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0, last_note TEXT)`,
  );
  const accessControl: AccessControlService = {
    canPerform: (p, t, principal, edges) =>
      evaluate(p, { principal, target: t, ...(edges !== undefined ? { edges } : {}) }),
  };
  const auditor: AuditorService = { emit: () => {}, recent: () => [], byTargets: () => [] };
  const deadlines: DeadlinesService = { arm: () => {}, satisfy: () => {}, listForTargets: () => [], listDue: () => [], markFired: () => false };
  const router = createHelloRouter({
    db,
    flowStore: new FlowStore(db), // creates machine_snapshots here, before tracking
    accessControl,
    auditor,
    deadlines,
    greetings: ["Hello"],
    maxHits: 100,
  });
  return { sqlite, router };
}

describe("hello perf budget", () => {
  it("greet: bounded query count, no N+1, no full scans", async () => {
    const { sqlite, router } = setup();
    const caller = router.createCaller({ principal: staff });
    const tracker = new QueryTracker(sqlite).start();
    await caller.greet({ note: "hi" });
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();

    expect(summary.n1Suspects).toHaveLength(0);
    // Tight bound (measured 6: maxHits cap-check select, machine snapshot
    // load+save, projection upsert, status' snapshot-load + hits-select). Any
    // extra query — e.g. an N+1 — trips this.
    expect(summary.total).toBeLessThanOrEqual(6);
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });

  it("status: a bounded read (2 queries), no N+1, no full scans", async () => {
    const { sqlite, router } = setup();
    const caller = router.createCaller({ principal: staff });
    await caller.greet({ note: "seed" });
    const tracker = new QueryTracker(sqlite).start();
    await caller.status();
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();

    expect(summary.n1Suspects).toHaveLength(0);
    expect(summary.total).toBeLessThanOrEqual(2);
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });
});
