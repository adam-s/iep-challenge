/**
 * buildWorkflowTree — a workflow's CURRENT state maps to done/active/future steps
 * (and terminal/denied ends) per the lifecycle spec. Guards the status math + the
 * terminal/denied handling that the State-timeline tab renders.
 */
import { describe, it, expect } from "vitest";
import { buildWorkflowTree } from "./workflowTree.js";

const statusOf = (children: readonly { id: string; status: string }[], state: string) =>
  children.find((c) => c.id.endsWith(`:${state}`))?.status;

/** A fixed start time for tests where top-level ordering is not under test. */
const T = "2026-01-01T00:00:00.000Z";

describe("buildWorkflowTree", () => {
  it("maps a mid-path state to done/active/future steps", () => {
    const [eval0] = buildWorkflowTree([{ id: "ev1", type: "evaluation", state: "reed_in_progress", createdAt: T }]);
    expect(eval0?.status).toBe("active");
    const kids = eval0?.children ?? [];
    expect(statusOf(kids, "proposed")).toBe("done");
    expect(statusOf(kids, "reed_in_progress")).toBe("active");
    expect(statusOf(kids, "consent_pending")).toBe("future");
    expect(statusOf(kids, "report_ready")).toBe("future");
  });

  it("the last happy-path step is a successful terminal", () => {
    const [consent] = buildWorkflowTree([{ id: "c1", type: "consent", state: "granted", createdAt: T }]);
    expect(consent?.status).toBe("terminal");
    expect(statusOf(consent?.children ?? [], "granted")).toBe("terminal");
  });

  it("an off-path denial terminal: all steps done + a denied end, parent denied", () => {
    const [elig] = buildWorkflowTree([{ id: "e1", type: "eligibility", state: "not_eligible", createdAt: T }]);
    expect(elig?.status).toBe("denied");
    const kids = elig?.children ?? [];
    expect(statusOf(kids, "pending")).toBe("done");
    expect(statusOf(kids, "eligible")).toBe("done");
    expect(statusOf(kids, "not_eligible")).toBe("denied");
  });

  it("the §300.300 outcome terminals: with-exceptions is a successful end; rejected is denied", () => {
    const tree = buildWorkflowTree([
      { id: "ard-x", type: "ard", state: "active_with_exceptions", createdAt: T },
      { id: "ard-r", type: "ard", state: "rejected", createdAt: T },
    ]);
    const exceptions = tree.find((n) => n.id === "ard-x");
    const rejected = tree.find((n) => n.id === "ard-r");
    expect(exceptions?.status).toBe("terminal");
    expect(statusOf(exceptions?.children ?? [], "active_with_exceptions")).toBe("terminal");
    expect(rejected?.status).toBe("denied");
    expect(statusOf(rejected?.children ?? [], "rejected")).toBe("denied");
  });

  it("ard adjourned_recording is active mid-path; superseded is denied", () => {
    const tree = buildWorkflowTree([
      { id: "ard-cur", type: "ard", state: "adjourned_recording", createdAt: T },
      { id: "ard-old", type: "ard", state: "superseded", createdAt: T },
    ]);
    const cur = tree.find((n) => n.id === "ard-cur");
    const old = tree.find((n) => n.id === "ard-old");
    expect(cur?.status).toBe("active");
    expect(statusOf(cur?.children ?? [], "adjourned_recording")).toBe("active");
    expect(statusOf(cur?.children ?? [], "active")).toBe("future");
    expect(old?.status).toBe("terminal"); // superseded = a completed prior cycle
  });

  it("attaches the signature roster + a count to the ARD's signing step (the gate)", () => {
    const sigs = [
      { partyId: "fam-ada", role: "parent", signed: true, posture: "agree", signedVersionN: 1, stale: false },
      { partyId: "casey", role: "case_manager", signed: false, posture: null, signedVersionN: null, stale: false },
      { partyId: "avery", role: "lea_representative", signed: false, posture: null, signedVersionN: null, stale: false },
    ];
    const [ard] = buildWorkflowTree(
      [{ id: "ard-ada", type: "ard", state: "adjourned_recording", createdAt: T }],
      new Map([["ard-ada", sigs]]),
    );
    const signingStep = (ard?.children ?? []).find((c) => c.id.endsWith(":adjourned_recording"));
    expect(signingStep?.detail).toBe("1 of 3 signed"); // glanceable count on the tree
    expect(signingStep?.signatures).toEqual(sigs); // the roster rides on the step
    // Steps that DON'T collect signatures carry none.
    const meeting = (ard?.children ?? []).find((c) => c.id.endsWith(":in_meeting"));
    expect(meeting?.signatures).toBeUndefined();
  });

  it("attaches a compliance deadline to the ARD node — due date in the subtitle, view on the node", () => {
    const deadline = { label: "Annual review", dueDate: "2026-06-12T14:00:00.000Z", status: "due_soon" as const, daysRemaining: 12 };
    const [ard] = buildWorkflowTree(
      [{ id: "ard-sam", type: "ard", state: "active", createdAt: T }],
      new Map(),
      new Map([["ard-sam", deadline]]),
    );
    expect(ard?.deadline).toEqual(deadline);
    expect(ard?.detail).toBe("Annual review due Jun 12, 2026"); // the glanceable subtitle (overrides "In effect")
  });

  it("orders top-level workflows by START TIME ascending (a later-started eval sorts below an older ard)", () => {
    // The Riley case: an ARD seeded earlier, an evaluation proposed later. Time-order
    // puts the older ARD on top even though canonical order would float evaluation up.
    const tree = buildWorkflowTree([
      { id: "ev", type: "evaluation", state: "reed_in_progress", createdAt: "2026-03-01T00:00:00.000Z" },
      { id: "ard", type: "ard", state: "in_meeting", createdAt: "2026-01-15T00:00:00.000Z" },
    ]);
    expect(tree.map((n) => n.id)).toEqual(["ard", "ev"]); // older first, regardless of type
  });

  it("flags an out-of-sequence workflow (an ard that started before its evaluation)", () => {
    const tree = buildWorkflowTree([
      { id: "ev", type: "evaluation", state: "reed_in_progress", createdAt: "2026-03-01T00:00:00.000Z" },
      { id: "ard", type: "ard", state: "in_meeting", createdAt: "2026-01-15T00:00:00.000Z" },
    ]);
    const ard = tree.find((n) => n.id === "ard");
    const ev = tree.find((n) => n.id === "ev");
    expect(ard?.flag).toEqual({ label: "Started before evaluation" }); // the later stage, started first
    expect(ev?.flag).toBeUndefined(); // the prerequisite itself isn't out of sequence
  });

  it("does not flag workflows that started in canonical order", () => {
    const tree = buildWorkflowTree([
      { id: "ev", type: "evaluation", state: "report_ready", createdAt: "2026-01-15T00:00:00.000Z" },
      { id: "ard", type: "ard", state: "proposed", createdAt: "2026-03-01T00:00:00.000Z" },
    ]);
    expect(tree.every((n) => n.flag === undefined)).toBe(true);
  });

  it("falls back to canonical type order (then unknown-type last, flat) when start times tie", () => {
    const tree = buildWorkflowTree([
      { id: "a", type: "amendment", state: "under_review", createdAt: T },
      { id: "x", type: "mystery", state: "whatever", createdAt: T },
      { id: "e", type: "evaluation", state: "reed_in_progress", createdAt: T },
    ]);
    expect(tree.map((n) => n.id)).toEqual(["e", "a", "x"]); // same instant → IDEA sequence, unknown to the end
    const mystery = tree.find((n) => n.id === "x");
    expect(mystery?.children).toBeUndefined(); // flat, no spec
    expect(mystery?.detail).toBe("whatever");
  });
});
