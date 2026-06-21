import { describe, expect, it } from "vitest";
import type { ActingPersona, GraphEdge } from "@/types/graph";
import { canPerform, type ActionKind } from "./can-perform";

// Compact fixture: 2 students, 1 teacher, 1 case manager, 1 specialist, 1 guardian, 1 admin.
const P = {
  lee: "p-lee", // teacher
  patel: "p-patel", // case manager
  rivera: "p-rivera", // specialist
  parentA: "p-parentA", // guardian (Adam's parent)
  admin: "p-admin", // administrator
};

const S = { adam: "s-adam", bella: "s-bella" };
const SEC = { ela3a: "sec-ela3a" };
const IEPV = { adam: "iv-adam", bella: "iv-bella" };
const GOAL = { adamReading: "g-adam-reading", bellaReading: "g-bella-reading" };
const SUP = { adamExtTime: "sup-adam-extTime", bellaChunked: "sup-bella-chunked" };
const SVC = { bellaSlp: "svc-bella-slp" };

function edge(
  predicate: GraphEdge["predicate"],
  subjectKind: GraphEdge["subjectKind"],
  subjectId: string,
  objectKind: GraphEdge["objectKind"],
  objectId: string,
): GraphEdge {
  return {
    id: `${predicate}:${subjectId}->${objectId}`,
    predicate,
    subjectKind,
    subjectId,
    objectKind,
    objectId,
    derived: false,
    sourceBasis: "manual",
  };
}

const EDGES: GraphEdge[] = [
  // Lee teaches ELA-3A; Adam is enrolled.
  edge("TEACHES", "person", P.lee, "section", SEC.ela3a),
  edge("ENROLLED_IN", "student", S.adam, "section", SEC.ela3a),
  // Patel case-manages Adam (not Bella).
  edge("CASE_MANAGES", "person", P.patel, "student", S.adam),
  // Rivera SLP services Bella.
  edge("PROVIDES_SERVICE_TO", "person", P.rivera, "student", S.bella),
  // IEPs.
  edge("HAS_ACTIVE_IEP", "student", S.adam, "iep_version", IEPV.adam),
  edge("HAS_ACTIVE_IEP", "student", S.bella, "iep_version", IEPV.bella),
  // CONTAINS: iep_version → goal/support/service.
  edge("CONTAINS", "iep_version", IEPV.adam, "goal", GOAL.adamReading),
  edge("CONTAINS", "iep_version", IEPV.adam, "support", SUP.adamExtTime),
  edge("CONTAINS", "iep_version", IEPV.bella, "goal", GOAL.bellaReading),
  edge("CONTAINS", "iep_version", IEPV.bella, "support", SUP.bellaChunked),
  edge("CONTAINS", "iep_version", IEPV.bella, "service_plan", SVC.bellaSlp),
  // RESPONSIBLE_FOR
  edge("RESPONSIBLE_FOR", "person", P.lee, "support", SUP.adamExtTime),
  edge("RESPONSIBLE_FOR", "person", P.rivera, "service_plan", SVC.bellaSlp),
  // Guardian
  edge("IS_LEGAL_PARTY_FOR", "person", P.parentA, "student", S.adam),
];

const persona = (id: string, kind: ActingPersona["kind"], name = id): ActingPersona => ({
  personId: id,
  displayName: name,
  kind,
});

const lee = persona(P.lee, "gen_ed_teacher", "Ms. Lee");
const patel = persona(P.patel, "case_manager", "Mr. Patel");
const rivera = persona(P.rivera, "related_service_provider", "Ms. Rivera");
const parentA = persona(P.parentA, "family", "Parent A");
const admin = persona(P.admin, "administrator", "Dr. Singh");
const auditor = persona("p-auditor", "administrator", "Ms. Torres");

const ctx = { edges: EDGES };

describe("canPerform — administrator + auditor base cases", () => {
  it("admin can do everything", () => {
    const actions: ActionKind[] = [
      { kind: "session.create", serviceId: SVC.bellaSlp, studentId: S.bella },
      { kind: "measurement.create", goalId: GOAL.adamReading },
      { kind: "support_delivery.record", supportId: SUP.adamExtTime, studentId: S.adam, lessonId: "lsn-1" },
      { kind: "notice.acknowledge", noticeId: "n-1", recipientPersonId: P.admin },
      { kind: "progress_report.create", iepVersionId: IEPV.adam },
      { kind: "progress_report.approve", iepVersionId: IEPV.adam },
      { kind: "iep.finalize", iepVersionId: IEPV.adam },
    ];
    for (const a of actions) {
      expect(canPerform(admin, a, ctx)).toEqual({ ok: true });
    }
  });

  // (Auditor persona dropped in the new architecture per ADR-0006/ADR-0007.
  // Read-only personas are not modeled; FERPA disclosure-log read access is
  // governed by the persona-scoped derive layer + the materialized disclosure
  // view per ADR-0008.)
});

describe("canPerform — session.create (specialist + case_manager only)", () => {
  it("specialist providing the service can log a session", () => {
    const a: ActionKind = { kind: "session.create", serviceId: SVC.bellaSlp, studentId: S.bella };
    expect(canPerform(rivera, a, ctx)).toEqual({ ok: true });
  });
  it("teacher cannot log service sessions", () => {
    const a: ActionKind = { kind: "session.create", serviceId: SVC.bellaSlp, studentId: S.bella };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("case manager can log a session for own caseload", () => {
    const a: ActionKind = { kind: "session.create", serviceId: SVC.bellaSlp, studentId: S.adam };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("specialist cannot log a session for a student they do NOT serve", () => {
    const a: ActionKind = { kind: "session.create", serviceId: SVC.bellaSlp, studentId: S.adam };
    expect(canPerform(rivera, a, ctx).ok).toBe(false);
  });
  it("guardian denied", () => {
    const a: ActionKind = { kind: "session.create", serviceId: SVC.bellaSlp, studentId: S.adam };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

describe("canPerform — measurement.create", () => {
  it("teacher can capture a measurement for an enrolled student's goal", () => {
    const a: ActionKind = { kind: "measurement.create", goalId: GOAL.adamReading };
    expect(canPerform(lee, a, ctx)).toEqual({ ok: true });
  });
  it("case manager can capture a measurement for own caseload", () => {
    const a: ActionKind = { kind: "measurement.create", goalId: GOAL.adamReading };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("teacher cannot capture for a student they don't enroll", () => {
    const a: ActionKind = { kind: "measurement.create", goalId: GOAL.bellaReading };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("guardian denied", () => {
    const a: ActionKind = { kind: "measurement.create", goalId: GOAL.adamReading };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

describe("canPerform — support_delivery.record", () => {
  it("teacher RESPONSIBLE_FOR the support and student enrolled in section can record", () => {
    const a: ActionKind = {
      kind: "support_delivery.record",
      supportId: SUP.adamExtTime,
      studentId: S.adam,
      lessonId: "lsn-1",
    };
    expect(canPerform(lee, a, ctx)).toEqual({ ok: true });
  });
  it("teacher cannot record for a student they don't teach", () => {
    const a: ActionKind = {
      kind: "support_delivery.record",
      supportId: SUP.bellaChunked,
      studentId: S.bella,
      lessonId: "lsn-2",
    };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("guardian denied", () => {
    const a: ActionKind = {
      kind: "support_delivery.record",
      supportId: SUP.adamExtTime,
      studentId: S.adam,
      lessonId: "lsn-1",
    };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

describe("canPerform — notice.acknowledge", () => {
  it("recipient can self-acknowledge", () => {
    const a: ActionKind = {
      kind: "notice.acknowledge",
      noticeId: "n-1",
      recipientPersonId: P.lee,
    };
    expect(canPerform(lee, a, ctx)).toEqual({ ok: true });
  });
  it("non-recipient cannot acknowledge for someone else", () => {
    const a: ActionKind = {
      kind: "notice.acknowledge",
      noticeId: "n-1",
      recipientPersonId: P.rivera,
    };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("guardian cannot acknowledge teacher notices even if recipient", () => {
    const a: ActionKind = {
      kind: "notice.acknowledge",
      noticeId: "n-1",
      recipientPersonId: P.parentA,
    };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

describe("canPerform — progress_report.create / approve", () => {
  it("case manager can create + approve for own caseload", () => {
    expect(
      canPerform(patel, { kind: "progress_report.create", iepVersionId: IEPV.adam }, ctx),
    ).toEqual({ ok: true });
    expect(
      canPerform(patel, { kind: "progress_report.approve", iepVersionId: IEPV.adam }, ctx),
    ).toEqual({ ok: true });
  });
  it("case manager cannot create for a student NOT on their caseload", () => {
    expect(
      canPerform(patel, { kind: "progress_report.create", iepVersionId: IEPV.bella }, ctx).ok,
    ).toBe(false);
  });
  it("teacher cannot create or approve progress reports", () => {
    expect(
      canPerform(lee, { kind: "progress_report.create", iepVersionId: IEPV.adam }, ctx).ok,
    ).toBe(false);
    expect(
      canPerform(lee, { kind: "progress_report.approve", iepVersionId: IEPV.adam }, ctx).ok,
    ).toBe(false);
  });
});

describe("canPerform — iep.finalize", () => {
  it("case manager can finalize own caseload IEP", () => {
    expect(
      canPerform(patel, { kind: "iep.finalize", iepVersionId: IEPV.adam }, ctx),
    ).toEqual({ ok: true });
  });
  it("specialist cannot finalize", () => {
    expect(
      canPerform(rivera, { kind: "iep.finalize", iepVersionId: IEPV.bella }, ctx).ok,
    ).toBe(false);
  });
  it("teacher cannot finalize", () => {
    expect(
      canPerform(lee, { kind: "iep.finalize", iepVersionId: IEPV.adam }, ctx).ok,
    ).toBe(false);
  });
});

describe("canPerform — notice.send", () => {
  it("administrator can send any notice", () => {
    const a: ActionKind = { kind: "notice.send", studentId: S.bella };
    expect(canPerform(admin, a, ctx)).toEqual({ ok: true });
  });
  it("case manager can send for own student", () => {
    const a: ActionKind = { kind: "notice.send", studentId: S.adam };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("case manager cannot send for a student they don't case-manage", () => {
    const a: ActionKind = { kind: "notice.send", studentId: S.bella };
    expect(canPerform(patel, a, ctx).ok).toBe(false);
  });
  it("teacher cannot send notices", () => {
    const a: ActionKind = { kind: "notice.send", studentId: S.adam };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("specialist cannot send notices", () => {
    const a: ActionKind = { kind: "notice.send", studentId: S.bella };
    expect(canPerform(rivera, a, ctx).ok).toBe(false);
  });
  it("family cannot send notices", () => {
    const a: ActionKind = { kind: "notice.send", studentId: S.adam };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

// Cluster 9 — iep.markImplementing has the same gate as iep.finalize: CM
// who CASE_MANAGES the version's student. Pins the new action kind so a
// future rights refactor can't quietly broaden it.
describe("canPerform — iep.markImplementing (Cluster 9)", () => {
  it("case manager can mark their own caseload's version", () => {
    const a: ActionKind = { kind: "iep.markImplementing", iepVersionId: IEPV.adam };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("case manager cannot mark a version they don't case-manage", () => {
    const a: ActionKind = { kind: "iep.markImplementing", iepVersionId: IEPV.bella };
    expect(canPerform(patel, a, ctx).ok).toBe(false);
  });
  it("teacher cannot mark implementation underway", () => {
    const a: ActionKind = { kind: "iep.markImplementing", iepVersionId: IEPV.adam };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("specialist cannot mark implementation underway", () => {
    const a: ActionKind = { kind: "iep.markImplementing", iepVersionId: IEPV.bella };
    expect(canPerform(rivera, a, ctx).ok).toBe(false);
  });
  it("family cannot mark implementation underway", () => {
    const a: ActionKind = { kind: "iep.markImplementing", iepVersionId: IEPV.adam };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
  it("admin bypasses (top-level allow)", () => {
    const a: ActionKind = { kind: "iep.markImplementing", iepVersionId: IEPV.adam };
    expect(canPerform(admin, a, ctx)).toEqual({ ok: true });
  });
});

// Cluster 10 — goal.flagForRevision mirrors measurement.create's gate
// (CM | RESPONSIBLE_FOR | teaches-the-student). The flag is the explicit
// human-in-the-loop verb on OBL-024 interim revision triggers.
describe("canPerform — goal.flagForRevision (Cluster 10)", () => {
  it("case manager can flag a goal on their caseload", () => {
    const a: ActionKind = { kind: "goal.flagForRevision", goalId: GOAL.adamReading };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("teacher whose section enrolls the student can flag", () => {
    const a: ActionKind = { kind: "goal.flagForRevision", goalId: GOAL.adamReading };
    expect(canPerform(lee, a, ctx)).toEqual({ ok: true });
  });
  it("teacher cannot flag a goal on a student they don't enroll", () => {
    const a: ActionKind = { kind: "goal.flagForRevision", goalId: GOAL.bellaReading };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("specialist cannot flag a goal on a student they don't service", () => {
    // Rivera services Bella, not Adam. Goal on Adam must be refused.
    const a: ActionKind = { kind: "goal.flagForRevision", goalId: GOAL.adamReading };
    expect(canPerform(rivera, a, ctx).ok).toBe(false);
  });
  it("family cannot flag goals", () => {
    const a: ActionKind = { kind: "goal.flagForRevision", goalId: GOAL.adamReading };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

// Cluster 13 — contact_log.create is CM-only and scoped to CASE_MANAGES.
// Contact-log entries are teacher-authored claims about parent
// conversations — defamation-adjacent, so the gate must be tight.
describe("canPerform — contact_log.create (Cluster 13)", () => {
  it("case manager can log contact on their own caseload", () => {
    const a: ActionKind = { kind: "contact_log.create", studentId: S.adam };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("case manager cannot log contact on a student they don't case-manage", () => {
    const a: ActionKind = { kind: "contact_log.create", studentId: S.bella };
    expect(canPerform(patel, a, ctx).ok).toBe(false);
  });
  it("teacher cannot log family contact", () => {
    const a: ActionKind = { kind: "contact_log.create", studentId: S.adam };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("specialist cannot log family contact", () => {
    const a: ActionKind = { kind: "contact_log.create", studentId: S.bella };
    expect(canPerform(rivera, a, ctx).ok).toBe(false);
  });
  it("family cannot log on themselves (this is a staff-side log)", () => {
    const a: ActionKind = { kind: "contact_log.create", studentId: S.adam };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

// Cluster 13 — consent.revoke now accepts the family persona via
// IS_LEGAL_PARTY_FOR while still accepting CMs via CASE_MANAGES. The
// dual gate has to keep both sides honest: family can revoke their own
// child's consent only, CM can revoke for their own caseload only.
describe("canPerform — consent.revoke dual gate (Cluster 13)", () => {
  it("family with IS_LEGAL_PARTY_FOR can revoke their own child's consent", () => {
    const a: ActionKind = {
      kind: "consent.revoke",
      consentId: "c-1",
      studentId: S.adam,
    };
    expect(canPerform(parentA, a, ctx)).toEqual({ ok: true });
  });
  it("family CANNOT revoke for a child they're not the legal party for", () => {
    const a: ActionKind = {
      kind: "consent.revoke",
      consentId: "c-2",
      studentId: S.bella,
    };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
  it("case manager can revoke for their own caseload", () => {
    const a: ActionKind = {
      kind: "consent.revoke",
      consentId: "c-3",
      studentId: S.adam,
    };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("case manager CANNOT revoke for a student they don't case-manage", () => {
    const a: ActionKind = {
      kind: "consent.revoke",
      consentId: "c-4",
      studentId: S.bella,
    };
    expect(canPerform(patel, a, ctx).ok).toBe(false);
  });
  it("teacher cannot revoke consent under any path", () => {
    const a: ActionKind = {
      kind: "consent.revoke",
      consentId: "c-5",
      studentId: S.adam,
    };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("consent.record stays CM-only (family cannot record, only revoke)", () => {
    const a: ActionKind = { kind: "consent.record", studentId: S.adam };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
});

// Cluster 14 — reed.record mirrors evaluation.transition (evaluator or
// case_manager with the right edge to the student). Closes OBL-006.
describe("canPerform — reed.record (Cluster 14)", () => {
  const evaluator: ActingPersona = {
    personId: "p-evaluator",
    displayName: "Dr. Esposito",
    kind: "evaluator",
  };
  // Extend the base edges so the evaluator is RESPONSIBLE_FOR Adam (Patel
  // case-manages Adam already).
  const ctxWithEvaluator = {
    edges: [
      ...EDGES,
      edge("RESPONSIBLE_FOR", "person", "p-evaluator", "student", S.adam),
    ],
  };

  it("evaluator with RESPONSIBLE_FOR edge can record REED", () => {
    const a: ActionKind = {
      kind: "reed.record",
      evaluationId: "ev-adam",
      studentId: S.adam,
    };
    expect(canPerform(evaluator, a, ctxWithEvaluator)).toEqual({ ok: true });
  });
  it("case manager on the student's caseload can record REED", () => {
    const a: ActionKind = {
      kind: "reed.record",
      evaluationId: "ev-adam",
      studentId: S.adam,
    };
    expect(canPerform(patel, a, ctxWithEvaluator)).toEqual({ ok: true });
  });
  it("evaluator without RESPONSIBLE_FOR edge to the student is refused", () => {
    const a: ActionKind = {
      kind: "reed.record",
      evaluationId: "ev-bella",
      studentId: S.bella,
    };
    expect(canPerform(evaluator, a, ctxWithEvaluator).ok).toBe(false);
  });
  it("gen-ed teacher cannot record REED", () => {
    const a: ActionKind = {
      kind: "reed.record",
      evaluationId: "ev-adam",
      studentId: S.adam,
    };
    expect(canPerform(lee, a, ctxWithEvaluator).ok).toBe(false);
  });
  it("family cannot record REED", () => {
    const a: ActionKind = {
      kind: "reed.record",
      evaluationId: "ev-adam",
      studentId: S.adam,
    };
    expect(canPerform(parentA, a, ctxWithEvaluator).ok).toBe(false);
  });
});

// Cluster 15 — iep.recordSupplement (autism + VI). CM-only, scoped to
// CASE_MANAGES the student. The supplement attaches to an IEP version
// but the gate is the student edge since CM authoring is what's gated.
describe("canPerform — iep.recordSupplement (Cluster 15)", () => {
  it("case manager on caseload can record autism supplement", () => {
    const a: ActionKind = {
      kind: "iep.recordSupplement",
      iepVersionId: IEPV.adam,
      studentId: S.adam,
      supplementKind: "autism",
    };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("case manager on caseload can record VI supplement", () => {
    const a: ActionKind = {
      kind: "iep.recordSupplement",
      iepVersionId: IEPV.adam,
      studentId: S.adam,
      supplementKind: "vi",
    };
    expect(canPerform(patel, a, ctx)).toEqual({ ok: true });
  });
  it("case manager NOT on this caseload is refused", () => {
    const a: ActionKind = {
      kind: "iep.recordSupplement",
      iepVersionId: IEPV.bella,
      studentId: S.bella,
      supplementKind: "autism",
    };
    expect(canPerform(patel, a, ctx).ok).toBe(false);
  });
  it("teacher cannot record supplements", () => {
    const a: ActionKind = {
      kind: "iep.recordSupplement",
      iepVersionId: IEPV.adam,
      studentId: S.adam,
      supplementKind: "autism",
    };
    expect(canPerform(lee, a, ctx).ok).toBe(false);
  });
  it("specialist cannot record supplements", () => {
    const a: ActionKind = {
      kind: "iep.recordSupplement",
      iepVersionId: IEPV.bella,
      studentId: S.bella,
      supplementKind: "vi",
    };
    expect(canPerform(rivera, a, ctx).ok).toBe(false);
  });
  it("family cannot record supplements", () => {
    const a: ActionKind = {
      kind: "iep.recordSupplement",
      iepVersionId: IEPV.adam,
      studentId: S.adam,
      supplementKind: "autism",
    };
    expect(canPerform(parentA, a, ctx).ok).toBe(false);
  });
});

describe("canPerform — temporal validity", () => {
  it("denies when relationship has ended before asOf", () => {
    const expired: GraphEdge = {
      ...edge("CASE_MANAGES", "person", P.patel, "student", S.adam),
      endAt: "2024-01-01",
    };
    const otherEdges = EDGES.filter(
      (e) => !(e.predicate === "CASE_MANAGES" && e.subjectId === P.patel && e.objectId === S.adam),
    );
    const a: ActionKind = { kind: "progress_report.create", iepVersionId: IEPV.adam };
    expect(
      canPerform(patel, a, { edges: [...otherEdges, expired], asOf: new Date("2026-01-01") }).ok,
    ).toBe(false);
  });
});
