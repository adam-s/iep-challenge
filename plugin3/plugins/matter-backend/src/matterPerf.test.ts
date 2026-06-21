/**
 * Perf budget — getMatter is a PK lookup; countMatters must be a COUNT(*), never
 * load-all-rows-.length. Guards the same regression workflow's count guards.
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { QueryTracker } from "@keystone/dev-tools";
import { createMatterService, ensureMatterTables } from "./service.js";

function setup() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureMatterTables(db);
  const svc = createMatterService(db);
  for (let i = 0; i < 12; i++) svc.createMatter({ id: `m-${i}`, type: "iep", title: `Matter ${i}` });
  return { sqlite, svc };
}

describe("matter perf budget", () => {
  it("getMatter: one PK read, no full scan", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    svc.getMatter("m-5");
    const summary = tracker.summary();
    const scans = tracker.explainScans();
    tracker.stop();
    expect(summary.total).toBe(1);
    expect(scans.filter((s) => s.fullScan)).toEqual([]);
  });

  it("countMatters: a single COUNT(*), never loads all rows", () => {
    const { sqlite, svc } = setup();
    const tracker = new QueryTracker(sqlite).start();
    expect(svc.countMatters()).toBe(12);
    const summary = tracker.summary();
    tracker.stop();
    expect(summary.total).toBe(1);
    expect(summary.byStatement.some((s) => /count\(\*\)/i.test(s.sql))).toBe(true);
    expect(summary.byStatement.some((s) => /select\s+\*/i.test(s.sql))).toBe(false);
  });
});
