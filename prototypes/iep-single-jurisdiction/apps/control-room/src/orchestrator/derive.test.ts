import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ActingPersona, GraphEdge } from "@iep/domain/rights";

// We mock @iep/data so derive() can be unit-tested without a live Postgres.
// The control-room run-time path is still integration-covered by running the
// orchestrator end-to-end against the iep_control_room database; this file
// pins the *contract* between derive.ts and its @iep/data callsites
// (loadActiveEdges, loadActingPersona, listEvaluationsForStudents,
// listPwnsForStudent) so a future refactor that quietly drops one is
// caught here.

const loadActiveEdges = vi.fn();
const loadActingPersona = vi.fn();
const listEvaluationsForStudents = vi.fn();
const listEvaluationsWithReed = vi.fn();
const listPwnsForStudent = vi.fn();
const listIncidentsForStudents = vi.fn();
const listNoticesForRecipient = vi.fn();
const listNoticesByVersions = vi.fn();
const listBehaviorObservationsForStudents = vi.fn();
const listAmendmentsForStudents = vi.fn();
// Default to empty for tests that don't care about audit cascade. The
// mock factory below reads this on every call so individual tests can
// reassign before invoking derive.
let listAuditLogsResult: Array<{
  id: string;
  action: string;
  resourceId: string;
  occurredAt: Date;
}> = [];

vi.mock("@iep/data", () => ({
  rightsQueries: {
    loadActiveEdges: (...args: unknown[]) => loadActiveEdges(...args),
    loadActingPersona: (...args: unknown[]) => loadActingPersona(...args),
  },
  evaluationQueries: {
    listEvaluationsForStudents: (...args: unknown[]) =>
      listEvaluationsForStudents(...args),
    listEvaluationsWithReed: (...args: unknown[]) =>
      listEvaluationsWithReed(...args),
  },
  pwnQueries: {
    listPwnsForStudent: (...args: unknown[]) => listPwnsForStudent(...args),
  },
  disciplineQueries: {
    listIncidentsForStudents: (...args: unknown[]) =>
      listIncidentsForStudents(...args),
  },
  noticeQueries: {
    listNoticesForRecipient: (...args: unknown[]) =>
      listNoticesForRecipient(...args),
    listNoticesByVersions: (...args: unknown[]) => listNoticesByVersions(...args),
  },
  observationQueries: {
    listBehaviorObservationsForStudents: (...args: unknown[]) =>
      listBehaviorObservationsForStudents(...args),
  },
  iepQueries: {
    listAmendmentsForStudents: (...args: unknown[]) =>
      listAmendmentsForStudents(...args),
  },
  auditQueries: {
    // Stub returns [] so the auditor / administrator branch in derive
    // resolves without exercising the DB. Tests that care about
    // auditSlice content can override via the variable below.
    listAuditLogs: (..._args: unknown[]) => Promise.resolve(listAuditLogsResult),
  },
}));

import { derive } from "./derive";
import type { ResolvedPersona } from "./personas";

const fakeDb = { __brand: "fake-db" } as never;

function caseManager(id = "person-cm"): ActingPersona {
  return { personId: id, displayName: "Casey", kind: "case_manager" };
}

function admin(id = "person-admin"): ActingPersona {
  return { personId: id, displayName: "Avery", kind: "administrator" };
}

function guardian(id = "person-guardian"): ActingPersona {
  return { personId: id, displayName: "Gloria", kind: "guardian" };
}

function edge(over: Partial<GraphEdge>): GraphEdge {
  return {
    id: over.id ?? "e-1",
    predicate: over.predicate ?? "CASE_MANAGES",
    subjectKind: over.subjectKind ?? "person",
    subjectId: over.subjectId ?? "person-cm",
    objectKind: over.objectKind ?? "student",
    objectId: over.objectId ?? "student-ada",
    derived: over.derived ?? false,
    sourceBasis: over.sourceBasis ?? "iep",
    startAt: over.startAt ?? null,
    endAt: over.endAt ?? null,
  };
}

function resolved(label: ResolvedPersona["label"], personId: string): ResolvedPersona {
  return {
    label,
    personId,
    email: `${label}@example.test`,
    displayName: label,
  };
}

beforeEach(() => {
  loadActiveEdges.mockReset();
  loadActingPersona.mockReset();
  listEvaluationsForStudents.mockReset();
  listEvaluationsWithReed.mockReset();
  listPwnsForStudent.mockReset();
  listIncidentsForStudents.mockReset();
  listNoticesForRecipient.mockReset();
  listBehaviorObservationsForStudents.mockReset();
  // Default to no PWNs / no discipline incidents / no REED captured /
  // no notices / no observations so existing test cases don't have to
  // opt in.
  listPwnsForStudent.mockResolvedValue([]);
  listIncidentsForStudents.mockResolvedValue([]);
  listEvaluationsWithReed.mockResolvedValue(new Set<string>());
  listNoticesForRecipient.mockResolvedValue([]);
  listNoticesByVersions.mockResolvedValue([]);
  listBehaviorObservationsForStudents.mockResolvedValue([]);
  listAmendmentsForStudents.mockResolvedValue([]);
});

describe("derive", () => {
  it("returns empty view when the person has no active role", async () => {
    loadActingPersona.mockResolvedValueOnce(null);

    const view = await derive(fakeDb, resolved("case_manager", "person-cm"));

    expect(view.queue).toEqual([]);
    expect(view.visibleStudents).toEqual([]);
    expect(loadActiveEdges).not.toHaveBeenCalled();
    expect(listEvaluationsForStudents).not.toHaveBeenCalled();
  });

  it("returns empty view when the persona has zero scoped students", async () => {
    loadActingPersona.mockResolvedValueOnce(caseManager());
    // No CASE_MANAGES edges pointing at our case manager.
    loadActiveEdges.mockResolvedValueOnce([
      edge({ predicate: "CASE_MANAGES", subjectId: "someone-else" }),
    ]);

    const view = await derive(fakeDb, resolved("case_manager", "person-cm"));

    expect(view.queue).toEqual([]);
    expect(view.visibleStudents).toEqual([]);
    expect(listEvaluationsForStudents).not.toHaveBeenCalled();
  });

  it("maps each scoped evaluation row to a queueKind=evaluation-<state> item", async () => {
    loadActingPersona.mockResolvedValueOnce(caseManager());
    loadActiveEdges.mockResolvedValueOnce([
      edge({
        predicate: "CASE_MANAGES",
        subjectId: "person-cm",
        objectId: "student-ada",
      }),
      edge({
        id: "e-2",
        predicate: "CASE_MANAGES",
        subjectId: "person-cm",
        objectId: "student-byron",
      }),
    ]);
    listEvaluationsForStudents.mockResolvedValueOnce([
      { id: "eval-1", studentId: "student-ada", state: "consent_pending" },
      { id: "eval-2", studentId: "student-byron", state: "report_drafted" },
    ]);

    const view = await derive(fakeDb, resolved("case_manager", "person-cm"));

    // Engine asserts against queueKind by string equality, so this is
    // the load-bearing shape — a regression here breaks every workflow
    // that uses `expect.queue.contains`.
    expect(view.queue).toEqual([
      {
        queueKind: "evaluation-consent_pending",
        subjectId: "eval-1",
        label: "eval consent_pending for student student-ada",
      },
      {
        queueKind: "evaluation-report_drafted",
        subjectId: "eval-2",
        label: "eval report_drafted for student student-byron",
      },
    ]);
    expect(view.visibleStudents).toHaveLength(2);
    expect(view.visibleStudents.map((s) => s.id).sort()).toEqual([
      "student-ada",
      "student-byron",
    ]);
  });

  it("calls listEvaluationsForStudents with exactly the visibility scope", async () => {
    loadActingPersona.mockResolvedValueOnce(caseManager());
    loadActiveEdges.mockResolvedValueOnce([
      edge({ predicate: "CASE_MANAGES", subjectId: "person-cm", objectId: "s1" }),
      edge({
        id: "e-2",
        predicate: "CASE_MANAGES",
        subjectId: "person-cm",
        objectId: "s2",
      }),
      // Edge for a different case manager — must NOT be in scope.
      edge({
        id: "e-3",
        predicate: "CASE_MANAGES",
        subjectId: "someone-else",
        objectId: "s99",
      }),
    ]);
    listEvaluationsForStudents.mockResolvedValueOnce([]);

    await derive(fakeDb, resolved("case_manager", "person-cm"));

    expect(listEvaluationsForStudents).toHaveBeenCalledTimes(1);
    const [, studentIdsArg] = listEvaluationsForStudents.mock.calls[0];
    expect((studentIdsArg as string[]).sort()).toEqual(["s1", "s2"]);
  });

  it("administrator sees every student that appears as edge subject or object", async () => {
    loadActingPersona.mockResolvedValueOnce(admin());
    loadActiveEdges.mockResolvedValueOnce([
      edge({
        predicate: "GUARDIAN_OF",
        subjectId: "guardian-1",
        subjectKind: "person",
        objectId: "student-ada",
      }),
      edge({
        id: "e-2",
        predicate: "ENROLLED_IN",
        subjectKind: "student",
        subjectId: "student-byron",
        objectKind: "section",
        objectId: "section-101",
      }),
    ]);
    listEvaluationsForStudents.mockResolvedValueOnce([
      { id: "eval-x", studentId: "student-ada", state: "report_finalized" },
    ]);

    const view = await derive(fakeDb, resolved("administrator", "person-admin"));

    const ids = view.visibleStudents.map((s) => s.id).sort();
    expect(ids).toEqual(["student-ada", "student-byron"]);
    expect(view.queue).toHaveLength(1);
    expect(view.queue[0].queueKind).toBe("evaluation-report_finalized");
  });

  it("auditSlice and decisionsAvailable are empty in Phase A — pinning the shape", async () => {
    loadActingPersona.mockResolvedValueOnce(caseManager());
    loadActiveEdges.mockResolvedValueOnce([
      edge({
        predicate: "CASE_MANAGES",
        subjectId: "person-cm",
        objectId: "student-ada",
      }),
    ]);
    listEvaluationsForStudents.mockResolvedValueOnce([]);

    const view = await derive(fakeDb, resolved("case_manager", "person-cm"));

    expect(view.auditSlice).toEqual([]);
    expect(view.decisionsAvailable).toEqual([]);
  });

  it("emits notice-pending queueKind for the guardian's own unacknowledged notices", async () => {
    // Notices are recipient-keyed, not student-keyed. The guardian's
    // queue surfaces their pending notices; admin + case_manager don't
    // (cross-persona visibility for them happens through the per-IEP
    // notify page, not a top-level queue).
    loadActingPersona.mockResolvedValueOnce(guardian());
    loadActiveEdges.mockResolvedValueOnce([
      edge({
        predicate: "GUARDIAN_OF",
        subjectKind: "person",
        subjectId: "person-guardian",
        objectKind: "student",
        objectId: "student-ada",
      }),
    ]);
    listEvaluationsForStudents.mockResolvedValueOnce([]);
    listNoticesForRecipient.mockResolvedValueOnce([
      {
        id: "notice-1",
        recipientPersonId: "person-guardian",
        iepVersionId: "ver-1",
      },
      {
        id: "notice-2",
        recipientPersonId: "person-guardian",
        iepVersionId: "ver-1",
      },
    ]);

    const view = await derive(fakeDb, resolved("guardian", "person-guardian"));

    expect(view.queue.filter((q) => q.queueKind === "notice-pending")).toEqual([
      {
        queueKind: "notice-pending",
        subjectId: "notice-1",
        label: "notice pending acknowledgement for recipient person-guardian",
      },
      {
        queueKind: "notice-pending",
        subjectId: "notice-2",
        label: "notice pending acknowledgement for recipient person-guardian",
      },
    ]);
  });

  it("does not surface notices for case_manager / administrator personas", async () => {
    // Even if listNoticesForRecipient would return rows for these
    // personas, derive doesn't call the query — admins and case
    // managers see notice status on the per-IEP notify page, not a
    // top-level queue.
    loadActingPersona.mockResolvedValueOnce(caseManager());
    loadActiveEdges.mockResolvedValueOnce([
      edge({
        predicate: "CASE_MANAGES",
        subjectId: "person-cm",
        objectId: "student-ada",
      }),
    ]);
    listEvaluationsForStudents.mockResolvedValueOnce([]);
    listNoticesForRecipient.mockResolvedValueOnce([
      // Even if the mock returned something, derive shouldn't ask.
      {
        id: "notice-should-not-surface",
        recipientPersonId: "person-cm",
        iepVersionId: "ver-1",
      },
    ]);

    const view = await derive(fakeDb, resolved("case_manager", "person-cm"));

    expect(view.queue.filter((q) => q.queueKind === "notice-pending")).toEqual(
      [],
    );
    expect(listNoticesForRecipient).not.toHaveBeenCalled();
  });

  it("emits a reed-captured badge for every evaluation in the REED set", async () => {
    // The cross-persona surface signal: REED capture doesn't change
    // eval state, so badges carry the visibility. Derive folds the
    // bulk REED set onto the visible eval ids.
    loadActingPersona.mockResolvedValueOnce(caseManager());
    loadActiveEdges.mockResolvedValueOnce([
      edge({
        predicate: "CASE_MANAGES",
        subjectId: "person-cm",
        objectId: "student-ada",
      }),
      edge({
        id: "e-2",
        predicate: "CASE_MANAGES",
        subjectId: "person-cm",
        objectId: "student-byron",
      }),
    ]);
    listEvaluationsForStudents.mockResolvedValueOnce([
      { id: "eval-1", studentId: "student-ada", state: "consent_pending" },
      { id: "eval-2", studentId: "student-byron", state: "in_progress" },
    ]);
    listEvaluationsWithReed.mockResolvedValueOnce(new Set(["eval-1"]));

    const view = await derive(fakeDb, resolved("case_manager", "person-cm"));

    expect(view.badges).toEqual([
      { badgeKind: "reed-captured", subjectId: "eval-1" },
    ]);
    // Eval-2 has no REED → no badge; the state-based queue item is the
    // only signal for that row.
    expect(view.queue.map((q) => q.subjectId)).toEqual(["eval-1", "eval-2"]);
  });
});
