import { describe, expect, it } from "vitest";
import type { WorkflowApi } from "./api.js";
import { workflowTarget } from "./validators.js";

// workflowTarget only reads workflows.getWorkflow(id), so a minimal
// stub stands in for the DB-backed WorkflowApi.
function stubWorkflows(
  rows: Readonly<Record<string, { matterId: string }>>,
): WorkflowApi {
  return {
    getWorkflow: (id: string) => rows[id],
  } as unknown as WorkflowApi;
}

describe("workflowTarget", () => {
  it("returns { workflowId, matterId } for an existing workflow", () => {
    const workflows = stubWorkflows({ "wf-1": { matterId: "matter-9" } });
    expect(workflowTarget(workflows, "wf-1", "pwn.send")).toEqual({
      workflowId: "wf-1",
      matterId: "matter-9",
    });
  });

  it("throws (does NOT fall back to matterId:'') when the workflow is missing", () => {
    const workflows = stubWorkflows({});
    expect(() => workflowTarget(workflows, "ghost", "pwn.send")).toThrowError(
      /pwn\.send: workflow "ghost" not found/,
    );
  });
});
