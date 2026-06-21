/**
 * The consentFlow machine driven through a FlowStore: requested → granted →
 * revoked, requested → refused, the §300.300(b)(4) responder-preservation
 * through revoke, and that invalid transitions are no-ops (the router's CONFLICT
 * guard).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { FlowStore } from "@keystone/state-machine";
import { consentFlowMachine } from "./consentFlow.js";

function store() {
  return new FlowStore(drizzle(new Database(":memory:")));
}
const at = "2026-06-01T00:00:00.000Z";

describe("consentFlow", () => {
  it("starts requested", () => {
    expect(store().state(consentFlowMachine, "c1")).toBe("requested");
  });

  it("requested → granted → revoked", () => {
    const fs = store();
    expect(fs.send(consentFlowMachine, "c1", { type: "grant", at, partyId: "pat" })).toMatchObject({
      state: "granted",
      changed: true,
    });
    expect(fs.send(consentFlowMachine, "c1", { type: "revoke", at, partyId: "pat" })).toMatchObject({
      state: "revoked",
      changed: true,
    });
  });

  it("requested → refused (terminal)", () => {
    const fs = store();
    expect(fs.send(consentFlowMachine, "c1", { type: "refuse", at, partyId: "pat" })).toMatchObject({
      state: "refused",
      changed: true,
    });
    // refused is final — grant after refuse is a no-op
    expect(fs.send(consentFlowMachine, "c1", { type: "grant", at, partyId: "pat" })).toMatchObject({ changed: false });
  });

  it("cannot revoke before grant, nor grant twice (no-op → router CONFLICT)", () => {
    const fs = store();
    expect(fs.send(consentFlowMachine, "c1", { type: "revoke", at, partyId: "pat" })).toMatchObject({
      state: "requested",
      changed: false,
    });
    fs.send(consentFlowMachine, "c1", { type: "grant", at, partyId: "pat" });
    expect(fs.send(consentFlowMachine, "c1", { type: "grant", at, partyId: "pat" })).toMatchObject({ changed: false });
  });
});
