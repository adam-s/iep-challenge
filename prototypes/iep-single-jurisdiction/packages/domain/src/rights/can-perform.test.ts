import { describe, expect, it } from "vitest";
import type { ActingPersona, GraphEdge } from "./types";
import { canPerform, type ActionKind } from "./can-perform";

// Compact fixture: 2 students, 1 teacher, 1 case manager, 1 specialist, 1 guardian, 1 admin.
const P = {
  lee: "p-lee",
  patel: "p-patel",
  rivera: "p-rivera",
  parentA: "p-parentA",
  admin: "p-admin",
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
  edge("TEACHES", "person", P.lee, "section", SEC.ela3a),
  edge("ENROLLED_IN", "student", S.adam, "section", SEC.ela3a),
  edge("CASE_MANAGES", "person", P.patel, "student", S.adam),
  edge("PROVIDES_SERVICE_TO", "person", P.rivera, "student", S.bella),
  edge("HAS_ACTIVE_IEP", "student", S.adam, "iep_version", IEPV.adam),
  edge("HAS_ACTIVE_IEP", "student", S.bella, "iep_version", IEPV.bella),
  edge("CONTAINS", "iep_version", IEPV.adam, "goal", GOAL.adamReading),
  edge("CONTAINS", "iep_version", IEPV.adam, "support", SUP.adamExtTime),
  edge("CONTAINS", "iep_version", IEPV.bella, "goal", GOAL.bellaReading),
  edge("CONTAINS", "iep_version", IEPV.bella, "support", SUP.bellaChunked),
  edge("CONTAINS", "iep_version", IEPV.bella, "service_plan", SVC.bellaSlp),
  edge("RESPONSIBLE_FOR", "person", P.lee, "support", SUP.adamExtTime),
  edge("RESPONSIBLE_FOR", "person", P.rivera, "service_plan", SVC.bellaSlp),
  edge("GUARDIAN_OF", "person", P.parentA, "student", S.adam),
];

const persona = (id: string, kind: ActingPersona["kind"], name = id): ActingPersona => ({
  personId: id,
  displayName: name,
  kind,
});

const lee = persona(P.lee, "teacher", "Ms. Lee");
const patel = persona(P.patel, "case_manager", "Mr. Patel");
const rivera = persona(P.rivera, "specialist", "Ms. Rivera");
const parentA = persona(P.parentA, "guardian", "Parent A");
const admin = persona(P.admin, "administrator", "Dr. Singh");
const auditor = persona("p-auditor", "auditor", "Ms. Torres");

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

  it("auditor is denied every write action", () => {
    const a: ActionKind = { kind: "measurement.create", goalId: GOAL.adamReading };
    expect(canPerform(auditor, a, ctx).ok).toBe(false);
  });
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

describe("canPerform — role.grant / role.end (admin-only)", () => {
  it("administrator can grant a role (admin bypass)", () => {
    expect(
      canPerform(
        admin,
        { kind: "role.grant", targetPersonId: P.lee },
        ctx,
      ),
    ).toEqual({ ok: true });
  });
  it("administrator can end a role (admin bypass)", () => {
    expect(
      canPerform(admin, { kind: "role.end", grantId: "grant-1" }, ctx),
    ).toEqual({ ok: true });
  });
  it("case_manager cannot grant a role", () => {
    const r = canPerform(
      patel,
      { kind: "role.grant", targetPersonId: P.lee },
      ctx,
    );
    expect(r.ok).toBe(false);
  });
  it("teacher cannot end a role", () => {
    expect(
      canPerform(lee, { kind: "role.end", grantId: "grant-1" }, ctx).ok,
    ).toBe(false);
  });
  it("auditor cannot grant a role (auditor deny short-circuit)", () => {
    expect(
      canPerform(
        auditor,
        { kind: "role.grant", targetPersonId: P.lee },
        ctx,
      ).ok,
    ).toBe(false);
  });
});

describe("canPerform — iep.transition", () => {
  it("case_manager with CASE_MANAGES edge can drive transitions", () => {
    expect(
      canPerform(
        patel,
        {
          kind: "iep.transition",
          iepVersionId: IEPV.adam,
          event: "send_notice",
        },
        ctx,
      ),
    ).toEqual({ ok: true });
  });
  it("case_manager without the edge for that student is denied", () => {
    const noEdges = EDGES.filter(
      (e) =>
        !(
          e.predicate === "CASE_MANAGES" &&
          e.subjectId === P.patel &&
          e.objectId === S.adam
        ),
    );
    const r = canPerform(
      patel,
      {
        kind: "iep.transition",
        iepVersionId: IEPV.adam,
        event: "send_notice",
      },
      { edges: noEdges },
    );
    expect(r.ok).toBe(false);
  });
  it("teacher persona cannot drive transitions regardless of edges", () => {
    expect(
      canPerform(
        lee,
        {
          kind: "iep.transition",
          iepVersionId: IEPV.adam,
          event: "send_notice",
        },
        ctx,
      ).ok,
    ).toBe(false);
  });
  it("administrator can drive transitions via admin bypass", () => {
    expect(
      canPerform(
        admin,
        {
          kind: "iep.transition",
          iepVersionId: IEPV.adam,
          event: "send_notice",
        },
        ctx,
      ),
    ).toEqual({ ok: true });
  });
});

describe("canPerform — goal.create", () => {
  it("administrator bypass allows", () => {
    expect(
      canPerform(
        admin,
        { kind: "goal.create", iepVersionId: IEPV.adam },
        ctx,
      ),
    ).toEqual({ ok: true });
  });
  it("case_manager with CASE_MANAGES → student allows", () => {
    expect(
      canPerform(
        patel,
        { kind: "goal.create", iepVersionId: IEPV.adam },
        ctx,
      ),
    ).toEqual({ ok: true });
  });
  it("case_manager without CASE_MANAGES → student denies", () => {
    const noEdges = EDGES.filter(
      (e) =>
        !(
          e.predicate === "CASE_MANAGES" &&
          e.subjectId === P.patel &&
          e.objectId === S.adam
        ),
    );
    const r = canPerform(
      patel,
      { kind: "goal.create", iepVersionId: IEPV.adam },
      { edges: noEdges },
    );
    expect(r.ok).toBe(false);
  });
  it("teacher persona denies regardless of edges", () => {
    expect(
      canPerform(
        lee,
        { kind: "goal.create", iepVersionId: IEPV.adam },
        ctx,
      ).ok,
    ).toBe(false);
  });
});

describe("canPerform — goal.update", () => {
  it("administrator bypass allows", () => {
    expect(
      canPerform(
        admin,
        { kind: "goal.update", goalId: GOAL.adamReading },
        ctx,
      ),
    ).toEqual({ ok: true });
  });
  it("case_manager with CASE_MANAGES → student-via-goal allows", () => {
    expect(
      canPerform(
        patel,
        { kind: "goal.update", goalId: GOAL.adamReading },
        ctx,
      ),
    ).toEqual({ ok: true });
  });
  it("case_manager without CASE_MANAGES → student-via-goal denies", () => {
    const noEdges = EDGES.filter(
      (e) =>
        !(
          e.predicate === "CASE_MANAGES" &&
          e.subjectId === P.patel &&
          e.objectId === S.adam
        ),
    );
    const r = canPerform(
      patel,
      { kind: "goal.update", goalId: GOAL.adamReading },
      { edges: noEdges },
    );
    expect(r.ok).toBe(false);
  });
  it("teacher persona denies regardless of edges", () => {
    expect(
      canPerform(
        lee,
        { kind: "goal.update", goalId: GOAL.adamReading },
        ctx,
      ).ok,
    ).toBe(false);
  });
});

describe("canPerform — audit.view (admin-only)", () => {
  it("administrator bypass allows", () => {
    expect(canPerform(admin, { kind: "audit.view" }, ctx)).toEqual({
      ok: true,
    });
  });
  it("case_manager denies", () => {
    expect(canPerform(patel, { kind: "audit.view" }, ctx).ok).toBe(false);
  });
  it("teacher denies", () => {
    expect(canPerform(lee, { kind: "audit.view" }, ctx).ok).toBe(false);
  });
  it("auditor denies (audit-log viewer is admin-scoped; auditor's read-only bias doesn't extend here)", () => {
    expect(canPerform(auditor, { kind: "audit.view" }, ctx).ok).toBe(false);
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
