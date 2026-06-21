/**
 * MatterService CRUD against real SQLite: create/get round-trip, the identifiers
 * JSON bag (default {} + update), listMatters, countMatters (COUNT(*)), and the
 * no-upsert update path.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createMatterService, ensureMatterTables, type MatterService } from "./service.js";

function setup(): MatterService {
  const db = drizzle(new Database(":memory:"));
  ensureMatterTables(db);
  return createMatterService(db);
}

let svc: MatterService;
beforeEach(() => {
  svc = setup();
});

describe("MatterService", () => {
  it("creates a matter with a default empty identifiers bag and round-trips it", () => {
    const m = svc.createMatter({ id: "m-1", type: "iep", title: "Sam Q." });
    expect(m).toMatchObject({ id: "m-1", type: "iep", title: "Sam Q." });
    expect(m.identifiers).toEqual({});
    expect(svc.getMatter("m-1")).toEqual(m); // through SQLite
  });

  it("round-trips a populated identifiers bag", () => {
    svc.createMatter({ id: "m-1", type: "iep", title: "Sam", identifiers: { sis: "S-100", state: "TX-9" } });
    expect(svc.getMatter("m-1")?.identifiers).toEqual({ sis: "S-100", state: "TX-9" });
  });

  it("returns undefined for a missing matter", () => {
    expect(svc.getMatter("ghost")).toBeUndefined();
  });

  it("lists and counts", () => {
    svc.createMatter({ id: "m-1", type: "iep", title: "A" });
    svc.createMatter({ id: "m-2", type: "504", title: "B" });
    expect(svc.listMatters().map((m) => m.id).sort()).toEqual(["m-1", "m-2"]);
    expect(svc.countMatters()).toBe(2);
  });

  it("counts 0 on an empty table", () => {
    expect(svc.countMatters()).toBe(0);
  });

  it("getMatters batch-reads a known id set (one query), skips missing ids, and []→[]", () => {
    svc.createMatter({ id: "m-1", type: "iep", title: "A" });
    svc.createMatter({ id: "m-2", type: "504", title: "B" });
    svc.createMatter({ id: "m-3", type: "iep", title: "C" });
    expect(svc.getMatters(["m-1", "m-3", "ghost"]).map((m) => m.id).sort()).toEqual(["m-1", "m-3"]);
    expect(svc.getMatters([])).toEqual([]); // empty in → empty out (no all-rows scan)
  });

  it("updateIdentifiers replaces the bag and bumps updatedAt; no upsert for a missing id", () => {
    const created = svc.createMatter({ id: "m-1", type: "iep", title: "A", identifiers: { sis: "old" } });
    const updated = svc.updateIdentifiers("m-1", { sis: "new", state: "TX-1" });
    expect(updated?.identifiers).toEqual({ sis: "new", state: "TX-1" });
    expect(updated?.createdAt).toBe(created.createdAt);
    expect(svc.getMatter("m-1")?.identifiers).toEqual({ sis: "new", state: "TX-1" }); // persisted
    expect(svc.updateIdentifiers("ghost", { x: 1 })).toBeUndefined();
    expect(svc.countMatters()).toBe(1);
  });

  it("updateIdentifiers actually advances updatedAt (guards the `updatedAt: now` write)", () => {
    // Fake the clock so the bump is observable: same-millisecond create/update
    // would otherwise make a >/!== assertion flaky. Catches a dropped bump.
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
      const created = svc.createMatter({ id: "m-1", type: "iep", title: "A" });
      vi.setSystemTime(new Date("2026-01-02T00:00:00.000Z"));
      const updated = svc.updateIdentifiers("m-1", { sis: "x" });
      expect(updated?.updatedAt).toBe("2026-01-02T00:00:00.000Z");
      expect(updated?.updatedAt).not.toBe(created.updatedAt);
      expect(updated?.createdAt).toBe("2026-01-01T00:00:00.000Z"); // createdAt frozen
    } finally {
      vi.useRealTimers();
    }
  });
});

afterEach(() => vi.useRealTimers());
