/**
 * eligibilityFlow through a FlowStore: pending → in_meeting → eligible/not_eligible,
 * withdraw, and the invalid-transition no-ops (the router's CONFLICT guard).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { FlowStore } from "@keystone/state-machine";
import { eligibilityFlowMachine } from "./eligibilityFlow.js";

const store = () => new FlowStore(drizzle(new Database(":memory:")));
const at = "2026-06-01T00:00:00.000Z";

describe("eligibilityFlow", () => {
  it("pending → in_meeting → eligible", () => {
    const fs = store();
    expect(fs.send(eligibilityFlowMachine, "e1", { type: "convene", at })).toMatchObject({ state: "in_meeting", changed: true });
    expect(
      fs.send(eligibilityFlowMachine, "e1", { type: "determine_eligible", at, category: "autism", basis: "b" }),
    ).toMatchObject({ state: "eligible", changed: true });
  });

  it("pending → in_meeting → not_eligible", () => {
    const fs = store();
    fs.send(eligibilityFlowMachine, "e1", { type: "convene", at });
    expect(fs.send(eligibilityFlowMachine, "e1", { type: "determine_not_eligible", at, basis: "b" })).toMatchObject({
      state: "not_eligible",
      changed: true,
    });
  });

  it("withdraw from pending and from in_meeting", () => {
    const a = store();
    expect(a.send(eligibilityFlowMachine, "e1", { type: "withdraw", at })).toMatchObject({ state: "withdrawn", changed: true });
    const b = store();
    b.send(eligibilityFlowMachine, "e2", { type: "convene", at });
    expect(b.send(eligibilityFlowMachine, "e2", { type: "withdraw", at })).toMatchObject({ state: "withdrawn", changed: true });
  });

  it("cannot determine before convening; terminal rejects further events (no-op)", () => {
    const fs = store();
    expect(fs.send(eligibilityFlowMachine, "e1", { type: "determine_eligible", at, category: "autism", basis: "b" })).toMatchObject({
      state: "pending",
      changed: false,
    });
    fs.send(eligibilityFlowMachine, "e1", { type: "convene", at });
    fs.send(eligibilityFlowMachine, "e1", { type: "determine_not_eligible", at, basis: "b" });
    expect(fs.send(eligibilityFlowMachine, "e1", { type: "withdraw", at })).toMatchObject({ changed: false });
  });
});
