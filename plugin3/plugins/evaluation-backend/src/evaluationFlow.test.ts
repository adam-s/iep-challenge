/**
 * evaluationFlow through a FlowStore — the REED pipeline + the skip_reed guard
 * (initial-only) + the §300.305(d) branch + no-op rejections.
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { FlowStore } from "@keystone/state-machine";
import { evaluationFlowMachine } from "./evaluationFlow.js";

const store = () => new FlowStore(drizzle(new Database(":memory:")));
const at = "2026-06-01T00:00:00.000Z";

describe("evaluationFlow", () => {
  it("proposed → reed_in_progress → consent_pending → testing → report_ready → eligibility_handoff", () => {
    const fs = store();
    expect(fs.send(evaluationFlowMachine, "e1", { type: "start_reed", at })).toMatchObject({ state: "reed_in_progress", changed: true });
    expect(fs.send(evaluationFlowMachine, "e1", { type: "complete_reed", at })).toMatchObject({ state: "consent_pending", changed: true });
    expect(fs.send(evaluationFlowMachine, "e1", { type: "consent_granted", at })).toMatchObject({ state: "testing", changed: true });
    expect(fs.send(evaluationFlowMachine, "e1", { type: "submit_report", at })).toMatchObject({ state: "report_ready", changed: true });
    expect(fs.send(evaluationFlowMachine, "e1", { type: "hand_off_to_eligibility", at, eligibilityWorkflowId: "x" })).toMatchObject({
      state: "eligibility_handoff",
      changed: true,
    });
  });

  it("skip_reed GUARD: allowed for initial, blocked (no-op) for reevaluation", () => {
    const a = store();
    expect(a.send(evaluationFlowMachine, "e1", { type: "skip_reed", at, kind: "initial" })).toMatchObject({
      state: "consent_pending",
      changed: true,
    });
    const b = store();
    expect(b.send(evaluationFlowMachine, "e2", { type: "skip_reed", at, kind: "reevaluation" })).toMatchObject({
      state: "proposed",
      changed: false,
    });
  });

  it("§300.305(d): reed_in_progress → determine_no_more_data (terminal); consent can be refused", () => {
    const a = store();
    a.send(evaluationFlowMachine, "e1", { type: "start_reed", at });
    expect(a.send(evaluationFlowMachine, "e1", { type: "determine_no_more_data", at })).toMatchObject({
      state: "no_additional_data_needed",
      changed: true,
    });
    const b = store();
    b.send(evaluationFlowMachine, "e2", { type: "start_reed", at });
    b.send(evaluationFlowMachine, "e2", { type: "complete_reed", at });
    expect(b.send(evaluationFlowMachine, "e2", { type: "consent_refused", at })).toMatchObject({
      state: "consent_refused",
      changed: true,
    });
  });

  it("out-of-order events are no-ops (router CONFLICT guard)", () => {
    const fs = store();
    expect(fs.send(evaluationFlowMachine, "e1", { type: "submit_report", at })).toMatchObject({ state: "proposed", changed: false });
    expect(fs.send(evaluationFlowMachine, "e1", { type: "hand_off_to_eligibility", at, eligibilityWorkflowId: "x" })).toMatchObject({
      changed: false,
    });
  });
});
