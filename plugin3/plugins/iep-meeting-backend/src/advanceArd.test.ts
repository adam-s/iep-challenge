/**
 * The ARD machine + the exported advance helpers (unit, no boot). Proves the
 * lifecycle transitions, the no-op CONFLICT guard, and — critically — that
 * `completeArdSignatures` (which the iep plugin calls on its last signature)
 * advances adjourned_recording → active and mirrors that to the workflow row.
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { AuditorService, DeadlinesService, StoredDeadline } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { createWorkflowService, ensureWorkflowTables, type WorkflowService } from "@keystone/plugin-workflow-backend";
import { ARD_MACHINE_ID, ARD_WORKFLOW_TYPE } from "@keystone/plugin-iep-meeting-common";
import { advanceArd, completeArdSignatures } from "./router.js";
import { ardFlowMachine } from "./ardFlow.js";

const noAudit: AuditorService = { emit: () => {}, recent: () => [], byTargets: () => [] };

/** In-memory deadlines — records arm/satisfy so the §300.324(b) wiring is assertable. */
function fakeDeadlines(): DeadlinesService & { rows: StoredDeadline[] } {
  const rows: StoredDeadline[] = [];
  return {
    rows,
    arm: (spec) => {
      const i = rows.findIndex((d) => d.targetId === spec.targetId && d.clockId === spec.clockId);
      const prior = i >= 0 ? rows[i] : undefined;
      if (prior !== undefined && (prior.satisfiedAt !== null || prior.firedAt !== null)) return;
      const row = { ...spec, armedAt: "1970-01-01T00:00:00.000Z", satisfiedAt: null, firedAt: null };
      if (i >= 0) rows.splice(i, 1, row);
      else rows.push(row);
    },
    satisfy: (t, c, at) => {
      const i = rows.findIndex((d) => d.targetId === t && d.clockId === c && d.satisfiedAt === null && d.firedAt === null);
      if (i >= 0) rows.splice(i, 1, { ...rows[i]!, satisfiedAt: at ?? "1970-01-01T00:00:00.000Z" });
    },
    listForTargets: (ids) => rows.filter((d) => ids.includes(d.targetId)),
    listDue: (now) => rows.filter((d) => d.dueAt <= now && d.satisfiedAt === null && d.firedAt === null),
    markFired: () => false,
  };
}

function setup(): { args: Parameters<typeof advanceArd>[0]; workflows: WorkflowService; deadlines: ReturnType<typeof fakeDeadlines> } {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureWorkflowTables(db);
  const workflows = createWorkflowService(db);
  const deadlines = fakeDeadlines();
  return { args: { db, flowStore: new FlowStore(db), workflows, auditor: noAudit, deadlines }, workflows, deadlines };
}

function makeArd(workflows: WorkflowService, id = "ard-1"): string {
  workflows.createWorkflow({ id, matterId: "m-1", type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state: "proposed" });
  return id;
}

describe("ardFlow machine", () => {
  it("starts proposed; waive_5_day_notice → in_meeting → reconciled → adjourned_recording", () => {
    const fs = new FlowStore(drizzle(new Database(":memory:")));
    expect(fs.state(ardFlowMachine, "a")).toBe("proposed");
    expect(fs.send(ardFlowMachine, "a", { type: "waive_5_day_notice" })).toMatchObject({ state: "in_meeting", changed: true });
    expect(fs.send(ardFlowMachine, "a", { type: "consensus_reached" })).toMatchObject({ state: "reconciled", changed: true });
    expect(fs.send(ardFlowMachine, "a", { type: "sign_agreement" })).toMatchObject({ state: "adjourned_recording", changed: true });
    expect(fs.send(ardFlowMachine, "a", { type: "signatures_complete" })).toMatchObject({ state: "active", changed: true });
  });

  it("out-of-order events are no-ops (the router's CONFLICT guard)", () => {
    const fs = new FlowStore(drizzle(new Database(":memory:")));
    expect(fs.send(ardFlowMachine, "a", { type: "convene_meeting" })).toMatchObject({ state: "proposed", changed: false });
    expect(fs.send(ardFlowMachine, "a", { type: "signatures_complete" })).toMatchObject({ changed: false });
  });
});

describe("advanceArd / completeArdSignatures", () => {
  it("advanceArd mirrors the machine state to the workflow row", () => {
    const { args, workflows } = setup();
    const id = makeArd(workflows);
    const state = advanceArd(args, id, { type: "waive_5_day_notice" }, "notice_waived", { visibility: "family", title: "Meeting notice waived" }, "casey");
    expect(state).toBe("in_meeting");
    expect(workflows.getWorkflow(id)?.state).toBe("in_meeting"); // mirrored
  });

  it("completeArdSignatures advances adjourned_recording → active", () => {
    const { args, workflows } = setup();
    const id = makeArd(workflows);
    advanceArd(args, id, { type: "waive_5_day_notice" }, "x", { visibility: "family", title: "x" }, "casey");
    advanceArd(args, id, { type: "consensus_reached" }, "x", { visibility: "family", title: "x" }, "casey");
    advanceArd(args, id, { type: "sign_agreement" }, "x", { visibility: "family", title: "x" }, "casey");
    expect(workflows.getWorkflow(id)?.state).toBe("adjourned_recording");
    expect(completeArdSignatures(args, id, "casey", "agree")).toBe("active");
    expect(workflows.getWorkflow(id)?.state).toBe("active");
  });

  it("entering active ARMS the §300.324(b) annual-review clock; leaving active SATISFIES it", () => {
    const { args, workflows, deadlines } = setup();
    const id = makeArd(workflows);
    advanceArd(args, id, { type: "waive_5_day_notice" }, "x", { visibility: "family", title: "x" }, "casey");
    advanceArd(args, id, { type: "consensus_reached" }, "x", { visibility: "family", title: "x" }, "casey");
    advanceArd(args, id, { type: "sign_agreement" }, "x", { visibility: "family", title: "x" }, "casey");
    // Adjournment arms NOTHING here (the parent-response clock is the router's,
    // armed in signAgreement — this helper path starts at the machine event).
    expect(deadlines.rows).toHaveLength(0);
    completeArdSignatures(args, id, "casey", "agree");
    expect(deadlines.rows).toHaveLength(1);
    expect(deadlines.rows[0]).toMatchObject({
      targetId: id,
      clockId: "annual_review",
      channel: "iep-meeting",
      satisfiedAt: null,
    });
    // A new cycle supersedes this ARD → its review clock is satisfied.
    advanceArd(args, id, { type: "supersede" }, "x", { visibility: "family", title: "x" }, "casey");
    expect(workflows.getWorkflow(id)?.state).toBe("superseded");
    expect(deadlines.rows[0]?.satisfiedAt).not.toBeNull();
  });

  it("a NEW cycle going active SUPERSEDES the prior operative ARD and retires its clock", () => {
    const { args, workflows, deadlines } = setup();
    const drive = (id: string) => {
      for (const e of ["waive_5_day_notice", "consensus_reached", "sign_agreement"] as const) {
        advanceArd(args, id, { type: e }, "x", { visibility: "family", title: "x" }, "casey");
      }
      completeArdSignatures(args, id, "casey", "agree");
    };
    const a = makeArd(workflows, "ard-a");
    drive(a);
    expect(deadlines.rows.find((d) => d.targetId === a)?.satisfiedAt).toBeNull();
    // The next cycle activates — ard-a is auto-superseded (machine + row), its clock retired.
    const b = makeArd(workflows, "ard-b");
    drive(b);
    expect(workflows.getWorkflow(a)?.state).toBe("superseded"); // the amendment hand-off
    expect(deadlines.rows.find((d) => d.targetId === a)?.satisfiedAt).not.toBeNull(); // retired
    expect(deadlines.rows.find((d) => d.targetId === b)?.satisfiedAt).toBeNull(); // the live clock
    expect(workflows.getWorkflow(b)?.state).toBe("active");
  });

  it("completeArdSignatures throws CONFLICT if the ARD isn't awaiting signatures", () => {
    const { args, workflows } = setup();
    const id = makeArd(workflows); // still "proposed"
    expect(() => completeArdSignatures(args, id, "casey", "agree")).toThrow();
  });

  it("outcome agree_with_exceptions → active_with_exceptions, OPERATIVE (annual clock arms)", () => {
    const { args, workflows, deadlines } = setup();
    const id = makeArd(workflows);
    for (const e of ["waive_5_day_notice", "consensus_reached", "sign_agreement"] as const) {
      advanceArd(args, id, { type: e }, "x", { visibility: "family", title: "x" }, "casey");
    }
    expect(completeArdSignatures(args, id, "casey", "agree_with_exceptions")).toBe("active_with_exceptions");
    expect(workflows.getWorkflow(id)?.state).toBe("active_with_exceptions");
    // Partially in force IS in force: the §300.324(b) review clock arms.
    expect(deadlines.rows.find((d) => d.targetId === id && d.clockId === "annual_review")?.satisfiedAt).toBeNull();
    // …and a later supersede satisfies it (operative-state symmetry).
    advanceArd(args, id, { type: "supersede" }, "x", { visibility: "family", title: "x" }, "casey");
    expect(deadlines.rows.find((d) => d.targetId === id && d.clockId === "annual_review")?.satisfiedAt).not.toBeNull();
  });

  it("outcome disagree → rejected: NOT operative — no annual clock, and a sibling operative ARD is NOT superseded", () => {
    const { args, workflows, deadlines } = setup();
    const drive = (id: string, outcome: "agree" | "disagree") => {
      for (const e of ["waive_5_day_notice", "consensus_reached", "sign_agreement"] as const) {
        advanceArd(args, id, { type: e }, "x", { visibility: "family", title: "x" }, "casey");
      }
      completeArdSignatures(args, id, "casey", outcome);
    };
    const a = makeArd(workflows, "ard-a");
    drive(a, "agree"); // cycle 1 in force
    const b = makeArd(workflows, "ard-b");
    drive(b, "disagree"); // the amendment cycle is declined
    expect(workflows.getWorkflow(b)?.state).toBe("rejected");
    // Stay-put: the declined cycle never touches the operative one.
    expect(workflows.getWorkflow(a)?.state).toBe("active");
    expect(deadlines.rows.find((d) => d.targetId === a && d.clockId === "annual_review")?.satisfiedAt).toBeNull();
    // A rejected cycle binds nothing — no annual-review clock of its own.
    expect(deadlines.rows.find((d) => d.targetId === b && d.clockId === "annual_review")).toBeUndefined();
  });

  it("ANY exit from the signing window satisfies the parent_response clock", () => {
    const { args, workflows, deadlines } = setup();
    const id = makeArd(workflows);
    for (const e of ["waive_5_day_notice", "consensus_reached", "sign_agreement"] as const) {
      advanceArd(args, id, { type: e }, "x", { visibility: "family", title: "x" }, "casey");
    }
    // The router (signAgreement) arms this; the helper path mirrors it here.
    deadlines.arm({
      targetId: id,
      clockId: "parent_response",
      channel: "iep-meeting",
      dueAt: "2099-01-01T00:00:00.000Z",
      topic: "iep-meeting/notices",
      notice: { visibility: "family", title: "IEP response overdue" },
    });
    completeArdSignatures(args, id, "casey", "disagree"); // a decline IS a response
    expect(deadlines.rows.find((d) => d.targetId === id && d.clockId === "parent_response")?.satisfiedAt).not.toBeNull();
  });
});
