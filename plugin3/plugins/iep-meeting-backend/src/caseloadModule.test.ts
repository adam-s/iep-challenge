/**
 * projectIepHead — the ARD-state → IEP-HEAD-status mapping. Guards the iep-common
 * phase projection (editable→Draft, signing→Awaiting signatures, active→In force)
 * so a renamed/added ARD state can't silently mis-label the caseload.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { createWorkflowService, ensureWorkflowTables } from "@keystone/plugin-workflow-backend";
import type { DeadlinesService, StoredDeadline } from "@keystone/backend-plugin-api";
import { ANNUAL_REVIEW_CLOCK, ARD_MACHINE_ID, ARD_STATES, ARD_WORKFLOW_TYPE } from "@keystone/plugin-iep-meeting-common";
import { createIepStatusContributor, createReviewDueContributor, projectIepHead } from "./caseloadModule.js";

const principal = { id: "casey", kind: "case_manager" };

describe("projectIepHead", () => {
  it("projects In force for active / forced_implementation", () => {
    expect(projectIepHead("active")).toMatchObject({ label: "In force", tone: "success" });
    expect(projectIepHead("forced_implementation")).toMatchObject({ label: "In force", tone: "success" });
  });

  it("projects Awaiting signatures for adjourned_recording", () => {
    expect(projectIepHead("adjourned_recording")).toMatchObject({ label: "Awaiting signatures", tone: "warning" });
  });

  it("projects the §300.300 outcome states — partial consent in force; declined flagged", () => {
    expect(projectIepHead("active_with_exceptions")).toMatchObject({ label: "In force — with exceptions", tone: "success" });
    expect(projectIepHead("rejected")).toMatchObject({ label: "Declined", tone: "danger" });
  });

  it("projects Draft for every pre-adjournment state", () => {
    for (const s of ["proposed", "notice_pending", "in_meeting", "reconciled", "recess_pending"]) {
      expect(projectIepHead(s)).toMatchObject({ label: "Draft", tone: "info" });
    }
  });

  it("projects No active IEP for superseded, unknown, or absent", () => {
    expect(projectIepHead("superseded")).toMatchObject({ label: "No active IEP", tone: "neutral" });
    expect(projectIepHead(undefined)).toMatchObject({ label: "No active IEP", tone: "neutral" });
  });

  it("always emits the iepStatus kind", () => {
    expect(projectIepHead("active").kind).toBe("iepStatus");
  });

  it("maps every reachable ARD state to a concrete label (no fallthrough gap)", () => {
    // Every real state must land on a non-default label EXCEPT superseded (a
    // terminal/no-active history). If a new state is added, this forces a decision.
    for (const s of ARD_STATES) {
      const label = projectIepHead(s).label;
      if (s === "superseded") expect(label).toBe("No active IEP");
      else expect(label).not.toBe("No active IEP");
    }
  });
});

describe("createIepStatusContributor — over a real WorkflowService", () => {
  afterEach(() => vi.useRealTimers());

  function setup() {
    const db = drizzle(new Database(":memory:"));
    ensureWorkflowTables(db);
    const workflows = createWorkflowService(db);
    const ard = (id: string, matterId: string, state: string) =>
      workflows.createWorkflow({ id, matterId, type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state });
    return { workflows, ard };
  }
  const labelFor = (workflows: ReturnType<typeof setup>["workflows"], matterId: string) =>
    createIepStatusContributor(workflows).enrich({ matterIds: [matterId], principal }).get(matterId)?.label;

  it("projects the matter's single ARD state", () => {
    const { workflows, ard } = setup();
    ard("a1", "m1", "active");
    expect(labelFor(workflows, "m1")).toBe("In force");
  });

  it("an OPERATIVE cycle outranks a newer in-progress one (the student still HAS an IEP in force)", () => {
    vi.useFakeTimers();
    const { workflows, ard } = setup();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    ard("a-old", "m1", "active"); // in force
    vi.setSystemTime(new Date("2026-02-01T00:00:00.000Z"));
    ard("a-new", "m1", "in_meeting"); // a newer amendment cycle being drafted
    expect(labelFor(workflows, "m1")).toBe("In force");
  });

  it("STAY-PUT: a newer REJECTED amendment cycle never hides the in-force IEP (red-team regression)", () => {
    vi.useFakeTimers();
    const { workflows, ard } = setup();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    ard("a-live", "m1", "active"); // cycle 1 — in force under stay-put
    vi.setSystemTime(new Date("2026-03-01T00:00:00.000Z"));
    ard("a-declined", "m1", "rejected"); // the declined amendment, updated last
    // Recency alone would read "Declined" while the IEP is legally in effect.
    expect(labelFor(workflows, "m1")).toBe("In force");

    // …but a rejected-only history reads Declined (nothing is in force).
    const only = setup();
    only.ard("r", "m2", "rejected");
    expect(labelFor(only.workflows, "m2")).toBe("Declined");
  });

  it("an OPEN SIGNING WINDOW outranks the operative cycle (the actionable state wins)", () => {
    vi.useFakeTimers();
    const { workflows, ard } = setup();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    ard("a-signing", "m1", "adjourned_recording");
    vi.setSystemTime(new Date("2026-02-01T00:00:00.000Z"));
    ard("a-live", "m1", "active");
    expect(labelFor(workflows, "m1")).toBe("Awaiting signatures");
  });

  it("ignores a superseded ARD in favor of a live one; superseded-only → No active IEP", () => {
    const { workflows, ard } = setup();
    ard("sup", "m1", "superseded");
    ard("live", "m1", "active");
    expect(labelFor(workflows, "m1")).toBe("In force"); // live wins over superseded

    const only = setup();
    only.ard("s", "m2", "superseded");
    expect(labelFor(only.workflows, "m2")).toBe("No active IEP");
  });

  it("ignores non-ARD workflows on the matter", () => {
    const { workflows } = setup();
    workflows.createWorkflow({ id: "c1", matterId: "m1", type: "consent", machineId: "consent.consentFlow", state: "granted" });
    expect(labelFor(workflows, "m1")).toBe("No active IEP"); // the consent workflow is not an ARD
  });
});

describe("createReviewDueContributor — the annual-review compliance cell (from the deadlines table)", () => {
  function setup() {
    const db = drizzle(new Database(":memory:"));
    ensureWorkflowTables(db);
    const workflows = createWorkflowService(db);
    const rows: StoredDeadline[] = [];
    const deadlines: DeadlinesService = {
      arm: (spec) => void rows.push({ ...spec, armedAt: "1970-01-01T00:00:00.000Z", satisfiedAt: null, firedAt: null }),
      satisfy: (t, c, at) => {
        const i = rows.findIndex((d) => d.targetId === t && d.clockId === c && d.satisfiedAt === null);
        if (i >= 0) rows.splice(i, 1, { ...rows[i]!, satisfiedAt: at ?? "x" });
      },
      listForTargets: (ids) => rows.filter((d) => ids.includes(d.targetId)),
      listDue: () => [],
      markFired: (t, c, at) => {
        const i = rows.findIndex((d) => d.targetId === t && d.clockId === c && d.satisfiedAt === null && d.firedAt === null);
        if (i < 0) return false;
        rows.splice(i, 1, { ...rows[i]!, firedAt: at });
        return true;
      },
    };
    const ard = (id: string, matterId: string, state = "active") =>
      workflows.createWorkflow({ id, matterId, type: ARD_WORKFLOW_TYPE, machineId: ARD_MACHINE_ID, state });
    const clock = (targetId: string, dueAt: string) =>
      deadlines.arm({
        targetId,
        clockId: ANNUAL_REVIEW_CLOCK,
        channel: "iep-meeting",
        dueAt,
        notice: { visibility: "family", title: "Annual review due" },
      });
    const cellFor = (matterId: string, now: string) =>
      createReviewDueContributor(workflows, deadlines, () => now).enrich({ matterIds: [matterId], principal }).get(matterId);
    return { workflows, deadlines, ard, clock, cellFor };
  }

  it("projects due_soon / Overdue / On track straight from the clock's dueAt", () => {
    const { ard, clock, cellFor } = setup();
    ard("ard-1", "m1");
    clock("ard-1", "2026-06-12T10:00:00.000Z");
    expect(cellFor("m1", "2026-05-31T00:00:00.000Z")).toMatchObject({ kind: "reviewDue", label: "Due soon", tone: "warning" });
    expect(cellFor("m1", "2026-08-01T00:00:00.000Z")).toMatchObject({ label: "Overdue", tone: "danger" });
    expect(cellFor("m1", "2026-01-01T00:00:00.000Z")).toMatchObject({ label: "On track", tone: "success" });
  });

  it("emits NO cell with no clock, and none once the clock is satisfied (a new cycle took over)", () => {
    const { ard, clock, cellFor, deadlines } = setup();
    ard("ard-1", "m1");
    expect(cellFor("m1", "2026-06-01T00:00:00.000Z")).toBeUndefined();
    clock("ard-1", "2026-06-12T10:00:00.000Z");
    deadlines.satisfy("ard-1", ANNUAL_REVIEW_CLOCK);
    expect(cellFor("m1", "2026-06-01T00:00:00.000Z")).toBeUndefined();
  });

  it("a FIRED (lapsed) clock still shows — Overdue until a new cycle satisfies it", () => {
    const { ard, clock, cellFor, deadlines } = setup();
    ard("ard-1", "m1");
    clock("ard-1", "2026-06-12T10:00:00.000Z");
    deadlines.markFired("ard-1", ANNUAL_REVIEW_CLOCK, "2026-06-13T00:00:00.000Z");
    expect(cellFor("m1", "2026-08-01T00:00:00.000Z")).toMatchObject({ label: "Overdue", tone: "danger" });
  });

  it("the latest-due unsatisfied clock wins when an old cycle's clock lingers", () => {
    const { ard, clock, cellFor } = setup();
    ard("ard-old", "m1", "superseded");
    ard("ard-new", "m1", "active");
    clock("ard-old", "2026-01-01T00:00:00.000Z"); // an unsatisfied straggler
    clock("ard-new", "2027-01-01T00:00:00.000Z");
    expect(cellFor("m1", "2026-06-01T00:00:00.000Z")).toMatchObject({ label: "On track" });
  });
});
