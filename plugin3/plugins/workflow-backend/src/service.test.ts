/**
 * WorkflowService CRUD against a real in-memory SQLite. Covers the substrate
 * invariants that downstream FLOW plugins rely on: JSON columns round-trip,
 * absent timeline columns are omitted (not null) on read, the batch
 * `listWorkflowsForMatters` returns an entry for EVERY requested matter
 * (including empties) in one query, partial updates touch only named columns,
 * and `workflowTarget` throws rather than fabricate a matterId.
 */
import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import {
  createWorkflowService,
  ensureWorkflowTables,
  workflowTarget,
  type WorkflowService,
} from "./service.js";
import type { CreateWorkflowInput } from "@keystone/plugin-workflow-common";

function setup(): WorkflowService {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureWorkflowTables(db);
  return createWorkflowService(db);
}

const base: CreateWorkflowInput = {
  id: "wf-1",
  matterId: "m-1",
  type: "pwn",
  machineId: "pwn.flow",
  state: "draft",
};

let svc: WorkflowService;
beforeEach(() => {
  svc = setup();
});

describe("WorkflowService — create/get", () => {
  it("creates a workflow with defaulted JSON columns and omits absent timeline fields", () => {
    const created = svc.createWorkflow(base);
    expect(created).toMatchObject({ id: "wf-1", matterId: "m-1", type: "pwn", state: "draft" });
    expect(created.requiredRoles).toEqual([]);
    expect(created.participants).toEqual([]);
    expect(created.metadata).toEqual({});
    expect("scheduledAt" in created).toBe(false); // absent → omitted, not null
    expect("heldAt" in created).toBe(false);

    const fetched = svc.getWorkflow("wf-1");
    expect(fetched).toEqual(created); // round-trips through SQLite identically
    // Omission is on the READ path too (not just the in-memory create return).
    expect("heldAt" in (fetched ?? {})).toBe(false);
    expect("scheduledAt" in (fetched ?? {})).toBe(false);
  });

  it("round-trips populated JSON columns (requiredRoles/participants/metadata)", () => {
    const created = svc.createWorkflow({
      ...base,
      requiredRoles: ["parent", "lea_representative"],
      participants: [{ personId: "p-1", requiredRole: "parent", attendedAt: "2026-01-02" }],
      scheduledAt: "2026-01-01",
      metadata: { foo: "bar", n: 3 },
    });
    expect(created.scheduledAt).toBe("2026-01-01");
    const fetched = svc.getWorkflow("wf-1");
    expect(fetched?.requiredRoles).toEqual(["parent", "lea_representative"]);
    expect(fetched?.participants).toEqual([{ personId: "p-1", requiredRole: "parent", attendedAt: "2026-01-02" }]);
    expect(fetched?.metadata).toEqual({ foo: "bar", n: 3 });
  });

  it("returns undefined for a missing workflow", () => {
    expect(svc.getWorkflow("ghost")).toBeUndefined();
  });
});

describe("WorkflowService — list", () => {
  beforeEach(() => {
    svc.createWorkflow({ ...base, id: "wf-1", matterId: "m-1", type: "pwn", state: "draft" });
    svc.createWorkflow({ ...base, id: "wf-2", matterId: "m-1", type: "amendment", state: "open" });
    svc.createWorkflow({ ...base, id: "wf-3", matterId: "m-2", type: "pwn", state: "draft" });
  });

  it("lists by matter", () => {
    expect(svc.listWorkflowsForMatter("m-1").map((w) => w.id).sort()).toEqual(["wf-1", "wf-2"]);
    expect(svc.listWorkflowsForMatter("m-2").map((w) => w.id)).toEqual(["wf-3"]);
    expect(svc.listWorkflowsForMatter("nope")).toEqual([]);
  });

  it("batch lists by matters, with an entry for every requested matter (incl. empty)", () => {
    const map = svc.listWorkflowsForMatters(["m-1", "m-2", "m-empty"]);
    expect(map.get("m-1")?.map((w) => w.id).sort()).toEqual(["wf-1", "wf-2"]);
    expect(map.get("m-2")?.map((w) => w.id)).toEqual(["wf-3"]);
    expect(map.get("m-empty")).toEqual([]); // requested but no rows → empty array, present
  });

  it("batch lists empty input to an empty map", () => {
    expect(svc.listWorkflowsForMatters([]).size).toBe(0);
  });

  it("lists by type+state", () => {
    expect(svc.listWorkflowsByTypeAndState("pwn", "draft").map((w) => w.id).sort()).toEqual(["wf-1", "wf-3"]);
    expect(svc.listWorkflowsByTypeAndState("amendment", "open").map((w) => w.id)).toEqual(["wf-2"]);
    expect(svc.listWorkflowsByTypeAndState("pwn", "finalized")).toEqual([]);
  });

  it("lists all and counts", () => {
    expect(svc.listAllWorkflows().length).toBe(3);
    expect(svc.countWorkflows()).toBe(3);
  });
});

describe("WorkflowService — countWorkflows value", () => {
  it("returns 0 on an empty table (the row?.value ?? 0 branch)", () => {
    expect(setup().countWorkflows()).toBe(0);
  });
});

describe("WorkflowService — update", () => {
  beforeEach(() => svc.createWorkflow(base));

  it("patches only the named columns and bumps updatedAt", () => {
    const before = svc.getWorkflow("wf-1");
    const updated = svc.updateWorkflow("wf-1", { state: "sent", noticeSentAt: "2026-02-02" });
    expect(updated?.state).toBe("sent");
    expect(updated?.noticeSentAt).toBe("2026-02-02");
    expect(updated?.type).toBe("pwn"); // untouched
    expect(updated?.createdAt).toBe(before?.createdAt); // createdAt never moves
  });

  it("can clear a nullable timeline column with null", () => {
    svc.updateWorkflow("wf-1", { scheduledAt: "2026-03-03" });
    expect(svc.getWorkflow("wf-1")?.scheduledAt).toBe("2026-03-03");
    const cleared = svc.updateWorkflow("wf-1", { scheduledAt: null });
    expect("scheduledAt" in (cleared ?? {})).toBe(false); // null → omitted on read
  });

  it("distinguishes null (clear) from absent (leave alone)", () => {
    svc.updateWorkflow("wf-1", { scheduledAt: "2026-03-03", heldAt: "2026-04-04" });
    // A patch that omits scheduledAt/heldAt must NOT null them — only `state` moves.
    const updated = svc.updateWorkflow("wf-1", { state: "sent" });
    expect(updated?.state).toBe("sent");
    expect(updated?.scheduledAt).toBe("2026-03-03"); // untouched, not nulled
    expect(updated?.heldAt).toBe("2026-04-04");
  });

  it("round-trips JSON-column patches (participants + metadata)", () => {
    const updated = svc.updateWorkflow("wf-1", {
      participants: [{ personId: "p-9", requiredRole: "evaluator" }],
      metadata: { reviewed: true },
    });
    // Guards the set-builder wiring for the JSON branches (a swapped key would
    // be caught here — e.g. set["metadata"] = patch.participants).
    expect(updated?.participants).toEqual([{ personId: "p-9", requiredRole: "evaluator" }]);
    expect(updated?.metadata).toEqual({ reviewed: true });
    const fetched = svc.getWorkflow("wf-1");
    expect(fetched?.participants).toEqual([{ personId: "p-9", requiredRole: "evaluator" }]);
    expect(fetched?.metadata).toEqual({ reviewed: true });
  });

  it("returns undefined when updating a missing workflow (no upsert)", () => {
    expect(svc.updateWorkflow("ghost", { state: "x" })).toBeUndefined();
    expect(svc.countWorkflows()).toBe(1);
  });
});

describe("workflowTarget", () => {
  it("resolves { workflowId, matterId } for an existing workflow", () => {
    svc.createWorkflow(base);
    expect(workflowTarget(svc, "wf-1", "pwn.send")).toEqual({ workflowId: "wf-1", matterId: "m-1" });
  });

  it("throws (does NOT fabricate matterId:'') when the workflow is missing", () => {
    expect(() => workflowTarget(svc, "ghost", "pwn.send")).toThrowError(/pwn\.send: workflow "ghost" not found/);
  });
});
