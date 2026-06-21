import { describe, expect, it } from "vitest";
import type { Workflow } from "@plugin/workflow";
import {
  buildWorkflowBranch,
  buildWorkflowStateTree,
} from "./buildWorkflowStateTree.js";

function ardWorkflow(state: string, metadata: Record<string, unknown> = {}): Workflow {
  return {
    id: "wf-ard-1",
    matterId: "matter-test",
    type: "ard",
    machineId: "iep-meeting.ardLifecycle",
    state,
    requiredRoles: [],
    participants: [],
    metadata,
    createdAt: "2026-05-01T10:00:00.000Z",
    updatedAt: "2026-05-20T10:00:00.000Z",
  };
}

function consentWorkflow(state: string, metadata: Record<string, unknown> = {}): Workflow {
  return {
    id: "wf-consent-1",
    matterId: "matter-test",
    type: "consent",
    machineId: "consent.consentFlow",
    state,
    requiredRoles: [],
    participants: [],
    metadata,
    createdAt: "2026-05-10T10:00:00.000Z",
    updatedAt: "2026-05-20T10:00:00.000Z",
  };
}

describe("buildWorkflowStateTree (ARD)", () => {
  it("emits one row per state in the ARD sequence", () => {
    const rows = buildWorkflowStateTree(ardWorkflow("proposed"));
    expect(rows.length).toBe(6); // proposed, notice_pending, in_meeting, reconciled, adjourned_recording, active
    expect(rows.map((r) => r.title)).toEqual([
      "Propose",
      "Notice",
      "Meet",
      "Agree",
      "Sign",
      "Active",
    ]);
  });

  it("marks past steps done, current active, future future", () => {
    const rows = buildWorkflowStateTree(
      ardWorkflow("in_meeting", {
        noticeSentAt: "2026-05-15T10:00:00.000Z",
      }),
    );
    expect(rows[0]?.status).toBe("done");      // proposed (past)
    expect(rows[1]?.status).toBe("done");      // notice_pending (past)
    expect(rows[2]?.status).toBe("active");    // in_meeting (current)
    expect(rows[3]?.status).toBe("future");    // reconciled
    expect(rows[4]?.status).toBe("future");    // adjourned_recording
    expect(rows[5]?.status).toBe("terminal");  // active (terminal-success kind)
  });

  it("uses the metadata stamp for the timestamp on past + current rows", () => {
    const rows = buildWorkflowStateTree(
      ardWorkflow("notice_pending", {
        noticeSentAt: "2026-05-18T10:00:00.000Z",
      }),
    );
    const notice = rows.find((r) => r.title === "Notice");
    expect(notice?.timestamp).toBe("2026-05-18T10:00:00.000Z");
  });

  it("attaches a CTA to the active row when the viewer is the actor", () => {
    const rows = buildWorkflowStateTree(ardWorkflow("proposed"), {
      viewer: { kind: "case_manager", id: "casey-liu" },
    });
    const active = rows.find((r) => r.status === "active");
    expect(active?.cta?.label).toBe("Send notice →");
    expect(active?.cta?.href).toBe(
      "/matters/matter-test/workflows/wf-ard-1",
    );
  });

  it("omits the CTA when the viewer is NOT the responsible actor", () => {
    const rows = buildWorkflowStateTree(ardWorkflow("proposed"), {
      viewer: { kind: "family", id: "pat-rivera" },
    });
    const active = rows.find((r) => r.status === "active");
    expect(active?.cta).toBeUndefined();
  });

  it("team-waitingOn matches every staff persona for the CTA", () => {
    // ARD in_meeting waits on team — a special-ed teacher reading it
    // should still get the CTA.
    const rows = buildWorkflowStateTree(ardWorkflow("in_meeting"), {
      viewer: { kind: "special_ed_teacher", id: "sam-davies" },
    });
    const active = rows.find((r) => r.status === "active");
    expect(active?.cta).toBeDefined();
  });

  it("active terminal state (ARD reaches `active`) renders as terminal", () => {
    const rows = buildWorkflowStateTree(
      ardWorkflow("active", {
        noticeSentAt: "2026-05-15",
        finalizedAt: "2026-05-29",
      }),
    );
    const last = rows[rows.length - 1];
    expect(last?.title).toBe("Active");
    expect(last?.status).toBe("terminal");
  });
});

describe("buildWorkflowStateTree (branches)", () => {
  it("consent refused → linear past + terminal branch row", () => {
    const rows = buildWorkflowStateTree(
      consentWorkflow("refused", {
        sentAt: "2026-05-10",
        refusedAt: "2026-05-12",
      }),
    );
    // The legacy linear sequence for consent is requested → granted.
    // After refused, we should see the past `requested` step (it has a
    // stamp) and then the `refused` branch row.
    const titles = rows.map((r) => r.title);
    expect(titles).toContain("Requested");
    expect(titles).toContain("Refused");
    const refused = rows.find((r) => r.title === "Refused");
    expect(refused?.status).toBe("denied"); // terminal-alarm
  });
});

describe("buildWorkflowBranch (root wrapper)", () => {
  it("wraps the workflow's rows under a parent node with title + detail", () => {
    const root = buildWorkflowBranch(
      ardWorkflow("proposed", { summary: "Annual review for Yusuf" }),
    );
    expect(root).toBeDefined();
    expect(root?.title).toBe("Annual review for Yusuf");
    expect(root?.detail).toMatch(/§300.323/);
    expect(root?.children?.length ?? 0).toBeGreaterThan(0);
  });

  it("falls back to the typeLabel when no summary is recorded", () => {
    const root = buildWorkflowBranch(ardWorkflow("proposed"));
    expect(root?.title).toBe("ARD meeting");
  });

  it("active workflows get status=active; final workflows get status=terminal", () => {
    const activeRoot = buildWorkflowBranch(ardWorkflow("proposed"));
    expect(activeRoot?.status).toBe("active");
    const doneRoot = buildWorkflowBranch(
      ardWorkflow("active", { finalizedAt: "2026-05-29" }),
    );
    expect(doneRoot?.status).toBe("terminal");
  });
});
