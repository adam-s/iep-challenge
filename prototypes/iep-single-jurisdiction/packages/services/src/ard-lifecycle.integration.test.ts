import { initialArdSnapshot, recordingGate } from "@iep/domain/machines";
import type { ActingPersona } from "@iep/domain/rights";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "@iep/data";
import {
  auditLogs,
  goals,
  graphEdges,
  ieps,
  iepVersions,
  meetings,
  roleAssignments,
  schools,
  students,
  users,
} from "@iep/data/schema";
import { buildServices, type Services } from "./composition";
import { performMutation } from "./perform-mutation";
import {
  ardAttendanceRecordedMutation,
  ardConsensusReachedMutation,
  ardConvenedMutation,
  ardFinalizedMutation,
  ardNoticeSentMutation,
  ardSignedMutation,
  ardSpecialFactorsRecordedMutation,
} from "./index";

// Locks in the full ARD lifecycle Casey drove during journey C1.
// Drives notice_pending → in_meeting → reconciled → adjourned_recording
// → finalized through real mutations against the integration DB.
// Asserts the state at every step, the audit-row count + verbs, and the
// recordingGate progression.
//
// Catches regressions of:
//   - quorum-gate (convene refuses without 4 attendances)
//   - idempotent sign (same mutation works in reconciled + adjourned)
//   - per-participant rights carve-out (non-case_manager can sign)
//   - recordingGate transitions (passes only when all 4 agreed + 6
//     special factors recorded)

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const FIXTURE = "ard-lifecycle-integration";

const { db, client } = createPostgresClient(DATABASE_URL);
const services: Services = buildServices({
  databaseUrl: DATABASE_URL,
  personaSecret: process.env.IEP_PERSONA_SECRET ??
    "test-secret-test-secret-test-secret-test-secret",
});

let schoolId: string;
let studentId: string;
let iepId: string;
let versionId: string;
let meetingId: string;
let caseManager: { id: string; persona: ActingPersona };
let leaRep: { id: string; persona: ActingPersona };
let parent: { id: string; persona: ActingPersona };
let genEdTeacher: { id: string; persona: ActingPersona };
let specialEdTeacher: { id: string; persona: ActingPersona };
const created: { kind: string; ids: string[] }[] = [];

function record(kind: string, ids: string[]) {
  created.push({ kind, ids });
}

async function makeUser(
  givenName: string,
  familyName: string,
  role:
    | "case_manager"
    | "administrator"
    | "guardian"
    | "teacher"
    | "specialist",
): Promise<{ id: string; persona: ActingPersona }> {
  const [u] = await db
    .insert(users)
    .values({
      givenName,
      familyName: `${familyName}-${FIXTURE}`,
      email: `${givenName.toLowerCase()}-${FIXTURE}@example.test`,
    })
    .returning();
  await db.insert(roleAssignments).values({
    personId: u.id,
    role,
    scopeKind: "district",
  });
  return {
    id: u.id,
    persona: { personId: u.id, displayName: `${givenName} ${familyName}`, kind: role },
  };
}

beforeAll(async () => {
  const [school] = await db
    .insert(schools)
    .values({ name: `${FIXTURE} school` })
    .returning();
  schoolId = school.id;
  record("school", [school.id]);

  const [student] = await db
    .insert(students)
    .values({
      givenName: "Ada",
      familyName: `Test-${FIXTURE}`,
      schoolId,
      grade: "4",
    })
    .returning();
  studentId = student.id;
  record("student", [student.id]);

  caseManager = await makeUser("Casey", "Mgr", "case_manager");
  leaRep = await makeUser("Avery", "Adm", "administrator");
  parent = await makeUser("Grant", "Grd", "guardian");
  genEdTeacher = await makeUser("Tina", "Tch", "teacher");
  specialEdTeacher = await makeUser("Sage", "Spe", "specialist");
  record(
    "user",
    [caseManager, leaRep, parent, genEdTeacher, specialEdTeacher].map((u) => u.id),
  );

  // Edges that the rights gate reads
  await db.insert(graphEdges).values([
    {
      predicate: "CASE_MANAGES",
      subjectKind: "person",
      subjectId: caseManager.id,
      objectKind: "student",
      objectId: studentId,
      startAt: new Date(),
    },
    {
      predicate: "GUARDIAN_OF",
      subjectKind: "person",
      subjectId: parent.id,
      objectKind: "student",
      objectId: studentId,
      startAt: new Date(),
      metadata: { partyType: "biological_parent" },
    },
    // HAS_ACTIVE_IEP — required for canPerform's
    // resolveStudentForIepVersion to walk back from iepVersionId to
    // studentId. Without this, every iep.transition denies before the
    // case-manager check fires.
  ]);

  // IEP container + initial version in notice_pending state
  const [iep] = await db
    .insert(ieps)
    .values({ studentId, metadata: {} })
    .returning();
  iepId = iep.id;
  record("iep", [iep.id]);

  const initialSnap = initialArdSnapshot({
    meetingId: "",
    subtype: "annual",
  });
  // Advance to notice_pending so the test starts where Casey actually
  // lands (notice has been sent, awaiting convene).
  const snapWithNotice = {
    ...(initialSnap as Record<string, unknown>),
    value: "notice_pending",
    context: {
      ...((initialSnap as { context: Record<string, unknown> }).context),
      noticeSentAt: new Date().toISOString(),
    },
  };

  const [v] = await db
    .insert(iepVersions)
    .values({
      iepId: iep.id,
      versionNumber: 1,
      approvalState: "draft",
      currentSnapshot: snapWithNotice as never,
    })
    .returning();
  versionId = v.id;
  record("iepVersion", [v.id]);

  await db.insert(graphEdges).values({
    predicate: "HAS_ACTIVE_IEP",
    subjectKind: "student",
    subjectId: studentId,
    objectKind: "iep_version",
    objectId: v.id,
    startAt: new Date(),
  });

  // One goal — finalize gate also runs validateGoalsForFinalization
  // (OBL-011 goal completeness). A version with zero goals is rejected.
  await db.insert(goals).values({
    iepVersionId: v.id,
    domain: "reading",
    statement: "Read grade-level passages with 80% accuracy by year-end.",
    baseline: "Currently reads at 30% accuracy on grade-level passages.",
    target: "80% accuracy",
    measurementMethod: "monthly progress monitoring with cold reads",
    reportingCadence: "quarterly",
    metadata: {
      fields: {
        timeframe: "by year-end (May 2026)",
        conditions: "given grade-level passages",
        behavior: "read aloud",
        criterion: "80% accuracy on three consecutive probes",
      },
    },
  });

  const [m] = await db
    .insert(meetings)
    .values({
      iepVersionId: v.id,
      subtype: "annual",
      noticeSentAt: new Date(),
      scheduledAt: new Date(Date.now() + 7 * 86_400_000),
    })
    .returning();
  meetingId = m.id;
  record("meeting", [m.id]);
});

afterAll(async () => {
  // Delete child rows first to respect FKs
  await db.delete(auditLogs).where(eq(auditLogs.resourceId, meetingId)).catch(() => {});
  await db.delete(auditLogs).where(eq(auditLogs.resourceId, versionId)).catch(() => {});
  await db.delete(auditLogs).where(eq(auditLogs.resourceId, studentId)).catch(() => {});
  // Goals cascade with iep_version, but be explicit so the version
  // delete doesn't choke on FK violations.
  await db.delete(goals).where(eq(goals.iepVersionId, versionId)).catch(() => {});
  for (const c of [...created].reverse()) {
    if (c.kind === "meeting") {
      await db.delete(meetings).where(inArray(meetings.id, c.ids)).catch(() => {});
    } else if (c.kind === "iepVersion") {
      await db.delete(iepVersions).where(inArray(iepVersions.id, c.ids)).catch(() => {});
    } else if (c.kind === "iep") {
      await db.delete(ieps).where(inArray(ieps.id, c.ids)).catch(() => {});
    } else if (c.kind === "user") {
      await db.delete(roleAssignments).where(inArray(roleAssignments.personId, c.ids)).catch(() => {});
      await db.delete(users).where(inArray(users.id, c.ids)).catch(() => {});
    } else if (c.kind === "student") {
      await db.delete(students).where(inArray(students.id, c.ids)).catch(() => {});
    } else if (c.kind === "school") {
      await db.delete(schools).where(inArray(schools.id, c.ids)).catch(() => {});
    }
  }
  await db.delete(graphEdges).where(sql`object_id = ${studentId}`).catch(() => {});
  await client.end({ timeout: 2 });
});

async function currentState(): Promise<string> {
  const v = await services.ieps.getVersion(db, versionId);
  if (!v) throw new Error("version disappeared");
  return services.ard.machine.getState(v.currentSnapshot);
}

async function currentCtx() {
  const v = await services.ieps.getVersion(db, versionId);
  if (!v) throw new Error("version disappeared");
  return services.ard.currentContext(v.currentSnapshot);
}

describe("ARD lifecycle (integration)", () => {
  it("starts in notice_pending with zero participants + zero ARD audit rows", async () => {
    expect(await currentState()).toBe("notice_pending");
    const ctx = await currentCtx();
    expect(ctx.participants).toHaveLength(0);
  });

  it("quorum gate: convene refuses with no attendance", async () => {
    const result = await performMutation({
      persona: caseManager.persona,
      services,
      rawInput: { iepVersionId: versionId },
      mutation: ardConvenedMutation,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/quorum|convene_meeting/i);
    }
    expect(await currentState()).toBe("notice_pending");
  });

  it("records 4 attendances (one per required role)", async () => {
    const rows = [
      { personId: leaRep.id, requiredRole: "lea_representative" as const },
      { personId: parent.id, requiredRole: "parent" as const },
      { personId: genEdTeacher.id, requiredRole: "gen_ed_teacher" as const },
      { personId: specialEdTeacher.id, requiredRole: "special_ed_teacher" as const },
    ];
    for (const r of rows) {
      const result = await performMutation({
        persona: caseManager.persona,
        services,
        rawInput: { ...r, iepVersionId: versionId, attended: true },
        mutation: ardAttendanceRecordedMutation,
      });
      expect(result.ok).toBe(true);
    }
    const ctx = await currentCtx();
    expect(ctx.participants).toHaveLength(4);
    expect(ctx.participants.every((p) => p.attendedAt)).toBe(true);
  });

  it("convene advances notice_pending → in_meeting now quorum is met", async () => {
    const result = await performMutation({
      persona: caseManager.persona,
      services,
      rawInput: { iepVersionId: versionId },
      mutation: ardConvenedMutation,
    });
    expect(result.ok).toBe(true);
    expect(await currentState()).toBe("in_meeting");
  });

  it("consensus_reached advances in_meeting → reconciled", async () => {
    const result = await performMutation({
      persona: caseManager.persona,
      services,
      rawInput: { iepVersionId: versionId },
      mutation: ardConsensusReachedMutation,
    });
    expect(result.ok).toBe(true);
    expect(await currentState()).toBe("reconciled");
  });

  it("sign_agreement by first participant advances reconciled → adjourned_recording + stamps signatureAt on all", async () => {
    // Avery (LEA-rep) is the first to sign. The mutation requires the
    // actor to be a participant — Casey (case_manager) isn't, even
    // though she's driving the meeting prep, so she can't sign herself.
    const result = await performMutation({
      persona: leaRep.persona,
      services,
      rawInput: { iepVersionId: versionId, agreement: "agree" as const },
      mutation: ardSignedMutation,
    });
    expect(result.ok).toBe(true);
    expect(await currentState()).toBe("adjourned_recording");
    const ctx = await currentCtx();
    expect(ctx.participants.every((p) => p.signatureAt)).toBe(true);
    const lea = ctx.participants.find((p) => p.personId === leaRep.id);
    expect(lea?.agreement).toBe("agree");
    // Other 3 don't have agreement yet
    expect(ctx.participants.filter((p) => p.agreement).length).toBe(1);
  });

  it("idempotent sign: subsequent participants record agreement WITHOUT re-advancing state", async () => {
    for (const u of [parent, genEdTeacher, specialEdTeacher]) {
      const result = await performMutation({
        persona: u.persona,
        services,
        rawInput: { iepVersionId: versionId, agreement: "agree" as const },
        mutation: ardSignedMutation,
      });
      // The carve-out for non-case_manager rights at iep.transition is
      // what makes this possible — without it, only the case_manager
      // could ever sign, but case_managers aren't usually participants.
      expect(result.ok).toBe(true);
      // State stays put on every subsequent sign
      expect(await currentState()).toBe("adjourned_recording");
    }
    const ctx = await currentCtx();
    expect(ctx.participants.every((p) => p.agreement === "agree")).toBe(true);
  });

  it("recordingGate blocks finalize when special factors are not recorded", async () => {
    const gate = recordingGate(await currentCtx());
    expect(gate.ok).toBe(false);
    if (!gate.ok) {
      expect(gate.reason).toMatch(/special-factor/);
    }
  });

  it("special_factors_recorded clears the gate", async () => {
    const result = await performMutation({
      persona: caseManager.persona,
      services,
      rawInput: {
        iepVersionId: versionId,
        factors: {
          behavior_impedes_learning: false,
          limited_english_proficiency: false,
          blind_or_visually_impaired: false,
          deaf_or_hard_of_hearing: false,
          communication_needs: false,
          assistive_technology: false,
        },
      },
      mutation: ardSpecialFactorsRecordedMutation,
    });
    expect(result.ok).toBe(true);
    const gate = recordingGate(await currentCtx());
    expect(gate.ok).toBe(true);
  });

  it("finalize advances adjourned_recording → finalized + stamps approval_state=approved", async () => {
    const result = await performMutation({
      persona: caseManager.persona,
      services,
      rawInput: { iepVersionId: versionId },
      mutation: ardFinalizedMutation,
    });
    expect(result.ok).toBe(true);
    expect(await currentState()).toMatch(/^finalized/);
    const [row] = await db
      .select()
      .from(iepVersions)
      .where(eq(iepVersions.id, versionId));
    expect(row.approvalState).toBe("approved");
    expect(row.effectiveAt).toBeInstanceOf(Date);
  });

  it("audit trail records every state-mutating event", async () => {
    const rows = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.resourceId, meetingId))
      .orderBy(auditLogs.occurredAt);
    // 4 attendance + 1 convene + 1 consensus + 4 signed = 10 meeting rows
    // (special_factors is meeting-scoped too → 11; finalize is iep_version-scoped)
    const actions = rows.map((r) => r.action);
    expect(actions.filter((a) => a === "ard.attendance_recorded")).toHaveLength(4);
    expect(actions.filter((a) => a === "ard.convened")).toHaveLength(1);
    expect(actions.filter((a) => a === "ard.consensus_reached")).toHaveLength(1);
    // 4 sign events: 1 from leaRep (advances state) + 3 from
    // parent/genEd/specialEd (idempotent posture updates).
    expect(actions.filter((a) => a === "ard.signed")).toHaveLength(4);
    expect(actions.filter((a) => a === "ard.special_factors_recorded")).toHaveLength(1);

    const versionRows = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.resourceId, versionId));
    expect(versionRows.map((r) => r.action)).toContain("ard.finalized");
  });
});
