import { describe, expect, it } from "vitest";
import type { Workflow } from "@plugin/workflow";
import { buildMatterStateTree } from "./buildMatterStateTree.js";

function wf(
  partial: Pick<Workflow, "id" | "type" | "state"> &
    Partial<Workflow>,
): Workflow {
  return {
    matterId: "m",
    machineId: `${partial.type}.flow`,
    requiredRoles: [],
    participants: [],
    metadata: {},
    createdAt: "2026-05-01T10:00:00.000Z",
    updatedAt: "2026-05-20T10:00:00.000Z",
    ...partial,
  } as Workflow;
}

describe("buildMatterStateTree", () => {
  it("orders top-level branches by federal precedence", () => {
    const tree = buildMatterStateTree([
      wf({ id: "ard", type: "ard", state: "proposed" }),
      wf({ id: "amend", type: "amendment", state: "requested" }),
      wf({ id: "eval", type: "evaluation", state: "reed_in_progress" }),
    ]);
    const topIds = tree.map((n) => n.id);
    expect(topIds).toEqual(["eval", "ard", "amend"]);
  });

  it("anchors a paired consent under the evaluation's consent_pending row", () => {
    const tree = buildMatterStateTree([
      wf({
        id: "eval-1",
        type: "evaluation",
        state: "reed_in_progress",
        metadata: { kind: "reevaluation", reedStartedAt: "2026-05-15" },
      }),
      wf({
        id: "consent-1",
        type: "consent",
        state: "requested",
        metadata: { evaluationWorkflowId: "eval-1" },
      }),
    ]);
    // Top-level should NOT include the consent — it's anchored.
    expect(tree.map((n) => n.id)).toEqual(["eval-1"]);
    // The eval's consent_pending row should have the consent nested.
    const evalBranch = tree[0]!;
    const consentRow = evalBranch.children?.find(
      (c) => c.id === "eval-1:consent_pending",
    );
    expect(consentRow).toBeDefined();
    const nestedConsent = consentRow?.children?.find(
      (c) => c.id === "consent-1",
    );
    expect(nestedConsent).toBeDefined();
  });

  it("attaches blocked-by on the eval's active consent_pending row when paired consent is still requested", () => {
    const tree = buildMatterStateTree([
      wf({
        id: "eval-2",
        type: "evaluation",
        state: "consent_pending",
        metadata: {
          kind: "reevaluation",
          reedStartedAt: "2026-05-15",
          consentRequestedAt: "2026-05-18",
        },
      }),
      wf({
        id: "consent-2",
        type: "consent",
        state: "requested",
        metadata: { evaluationWorkflowId: "eval-2" },
      }),
    ]);
    const activeRow = tree[0]?.children?.find(
      (c) => c.id === "eval-2:consent_pending",
    );
    expect(activeRow?.blockedBy?.length).toBe(1);
    expect(activeRow?.blockedBy?.[0]?.reason).toMatch(/parent consent/i);
  });

  it("does NOT attach blocked-by once paired consent is granted", () => {
    const tree = buildMatterStateTree([
      wf({
        id: "eval-3",
        type: "evaluation",
        state: "consent_pending",
        metadata: { kind: "reevaluation", reedStartedAt: "2026-05-15" },
      }),
      wf({
        id: "consent-3",
        type: "consent",
        state: "granted",
        metadata: {
          evaluationWorkflowId: "eval-3",
          grantedAt: "2026-05-20",
        },
      }),
    ]);
    const activeRow = tree[0]?.children?.find(
      (c) => c.id === "eval-3:consent_pending",
    );
    expect(activeRow?.blockedBy).toBeUndefined();
  });

  it("closed workflows collapse into a single 'Closed · N' bottom row", () => {
    const tree = buildMatterStateTree([
      wf({ id: "ard-active", type: "ard", state: "active",
        metadata: { finalizedAt: "2026-04-01" } }),
      wf({ id: "consent-done", type: "consent", state: "granted",
        metadata: { grantedAt: "2026-04-02" } }),
      wf({ id: "ard-open", type: "ard", state: "proposed" }),
    ]);
    const closedNode = tree.find((n) => n.id === "_closed_disclosure");
    expect(closedNode).toBeDefined();
    expect(closedNode?.title).toMatch(/Closed · 2/);
    expect(closedNode?.children?.length).toBe(2);
  });
});
