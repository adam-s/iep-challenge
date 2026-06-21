/**
 * amendmentFlow through a FlowStore: the two terminal branches + withdraw from
 * both non-terminal states + invalid-transition no-ops (router CONFLICT guard).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { FlowStore } from "@keystone/state-machine";
import { amendmentFlowMachine } from "./amendmentFlow.js";

const store = () => new FlowStore(drizzle(new Database(":memory:")));
const at = "2026-06-01T00:00:00.000Z";

describe("amendmentFlow", () => {
  it("requested → under_review → applied", () => {
    const fs = store();
    expect(fs.send(amendmentFlowMachine, "a1", { type: "respond", at })).toMatchObject({ state: "under_review", changed: true });
    expect(fs.send(amendmentFlowMachine, "a1", { type: "consent", at })).toMatchObject({ state: "applied", changed: true });
  });

  it("requested → under_review → routed_to_meeting", () => {
    const fs = store();
    fs.send(amendmentFlowMachine, "a1", { type: "respond", at });
    expect(
      fs.send(amendmentFlowMachine, "a1", { type: "route_to_meeting", at, routedToArdWorkflowId: "ard-1" }),
    ).toMatchObject({ state: "routed_to_meeting", changed: true });
  });

  it("withdraw from requested and from under_review", () => {
    const a = store();
    expect(a.send(amendmentFlowMachine, "a1", { type: "withdraw", at })).toMatchObject({ state: "withdrawn", changed: true });
    const b = store();
    b.send(amendmentFlowMachine, "a2", { type: "respond", at });
    expect(b.send(amendmentFlowMachine, "a2", { type: "withdraw", at })).toMatchObject({ state: "withdrawn", changed: true });
  });

  it("consent before respond is a no-op; applied is terminal", () => {
    const fs = store();
    expect(fs.send(amendmentFlowMachine, "a1", { type: "consent", at })).toMatchObject({ state: "requested", changed: false });
    fs.send(amendmentFlowMachine, "a1", { type: "respond", at });
    fs.send(amendmentFlowMachine, "a1", { type: "consent", at });
    expect(fs.send(amendmentFlowMachine, "a1", { type: "withdraw", at })).toMatchObject({ changed: false });
  });
});
