import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { QueryTracker } from "./queryTracker.js";

function seeded() {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE t (id INTEGER PRIMARY KEY, label TEXT)");
  db.exec("INSERT INTO t (label) VALUES ('a'), ('b'), ('c')");
  return db;
}

describe("QueryTracker", () => {
  it("counts operations and flags an N+1 (same SQL run > threshold)", () => {
    const db = seeded();
    const t = new QueryTracker(db).start();
    for (const id of [1, 2, 3]) db.prepare("SELECT * FROM t WHERE id = ?").get(id);
    db.prepare("SELECT count(*) FROM t").get();
    const s = t.summary();
    t.stop();
    expect(s.total).toBe(4);
    expect(s.distinct).toBe(2);
    expect(s.n1Suspects).toHaveLength(1);
    expect(s.n1Suspects[0]?.sql).toMatch(/WHERE id = \?/);
    expect(s.n1Suspects[0]?.count).toBe(3);
  });

  it("flags a full scan on an unindexed column", () => {
    const db = seeded();
    const t = new QueryTracker(db).start();
    db.prepare("SELECT * FROM t WHERE label = ?").get("a");
    const scans = t.explainScans();
    t.stop();
    const found = scans.find((s) => /label/.test(s.sql));
    expect(found?.fullScan).toBe(true);
  });

  it("does NOT flag a primary-key lookup as a full scan", () => {
    const db = seeded();
    const t = new QueryTracker(db).start();
    db.prepare("SELECT * FROM t WHERE id = ?").get(1);
    const scans = t.explainScans();
    t.stop();
    const found = scans.find((s) => /WHERE id = \?/.test(s.sql));
    expect(found?.fullScan).toBe(false);
  });

  it("restores prepare on stop (no leak of the patch)", () => {
    const db = seeded();
    const original = db.prepare;
    const t = new QueryTracker(db).start();
    expect(db.prepare).not.toBe(original);
    t.stop();
    expect(db.prepare).toBe(original);
  });

  it("measure() runs a fn under tracking and returns its summary", async () => {
    const db = seeded();
    const summary = await QueryTracker.measure(db, () => {
      db.prepare("SELECT * FROM t WHERE id = ?").get(1);
    });
    expect(summary.total).toBe(1);
  });
});
