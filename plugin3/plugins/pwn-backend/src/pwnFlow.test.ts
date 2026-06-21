/**
 * The pwnFlow machine, driven through a FlowStore (snapshot-persisted), proving
 * the §300.503 lifecycle: drafted → sent → acknowledged|objected, plus void from
 * drafted/sent, and that invalid transitions don't change state (the machine
 * guard the router relies on for its CONFLICT floor).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { FlowStore } from "@keystone/state-machine";
import { pwnFlowMachine } from "./pwnFlow.js";

function store() {
  return new FlowStore(drizzle(new Database(":memory:")));
}
const at = "2026-06-01T00:00:00.000Z";

describe("pwnFlow", () => {
  it("starts drafted", () => {
    expect(store().state(pwnFlowMachine, "p1")).toBe("drafted");
  });

  it("drafted → sent → acknowledged", () => {
    const fs = store();
    expect(fs.send(pwnFlowMachine, "p1", { type: "send", at })).toMatchObject({ state: "sent", changed: true });
    expect(fs.send(pwnFlowMachine, "p1", { type: "acknowledge", at })).toMatchObject({
      state: "acknowledged",
      changed: true,
    });
  });

  it("drafted → sent → objected", () => {
    const fs = store();
    fs.send(pwnFlowMachine, "p1", { type: "send", at });
    expect(fs.send(pwnFlowMachine, "p1", { type: "object", at })).toMatchObject({ state: "objected", changed: true });
  });

  it("void from drafted and from sent", () => {
    const a = store();
    expect(a.send(pwnFlowMachine, "p1", { type: "void", at })).toMatchObject({ state: "voided", changed: true });
    const b = store();
    b.send(pwnFlowMachine, "p2", { type: "send", at });
    expect(b.send(pwnFlowMachine, "p2", { type: "void", at })).toMatchObject({ state: "voided", changed: true });
  });

  it("invalid transitions don't change state (changed:false — the router's CONFLICT guard)", () => {
    const fs = store();
    // acknowledge before send → no-op
    expect(fs.send(pwnFlowMachine, "p1", { type: "acknowledge", at })).toMatchObject({ state: "drafted", changed: false });
    // send twice → second is a no-op
    fs.send(pwnFlowMachine, "p1", { type: "send", at });
    expect(fs.send(pwnFlowMachine, "p1", { type: "send", at })).toMatchObject({ state: "sent", changed: false });
    // terminal: acknowledged accepts nothing further
    fs.send(pwnFlowMachine, "p1", { type: "acknowledge", at });
    expect(fs.send(pwnFlowMachine, "p1", { type: "object", at })).toMatchObject({ state: "acknowledged", changed: false });
  });

  it("persists across FlowStore instances bound to the same db", () => {
    const sqlite = new Database(":memory:");
    const db = drizzle(sqlite);
    const fs1 = new FlowStore(db);
    fs1.send(pwnFlowMachine, "p1", { type: "send", at });
    const fs2 = new FlowStore(db);
    expect(fs2.state(pwnFlowMachine, "p1")).toBe("sent"); // snapshot survived
  });
});
