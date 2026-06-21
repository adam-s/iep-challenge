import { initialArdSnapshot } from "@iep/domain/machines";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "../client";
import {
  goals,
  ieps,
  iepVersions,
  meetings,
  servicePlans,
  supportObligations,
} from "../schema/iep";
import { schools } from "../schema/school";
import { students } from "../schema/student";
import {
  createGoal,
  createIep,
  createIepVersion,
  createMeeting,
  getGoal,
  getIep,
  getIepVersion,
  listGoalsForIepVersion,
  listIepsForStudents,
  listMeetingsForIepVersion,
  listServicePlansForIepVersion,
  listSupportsForIepVersion,
  updateGoal,
  updateIepVersionSnapshot,
  updateMeeting,
} from "./iep";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const { db, client } = createPostgresClient(DATABASE_URL);

const FIXTURE = "iep-integration";

let schoolId: string;
let studentAId: string;
let studentBId: string;
const createdSchoolIds: string[] = [];
const createdStudentIds: string[] = [];
const createdIepIds: string[] = [];
const createdIepVersionIds: string[] = [];
const createdMeetingIds: string[] = [];

beforeAll(async () => {
  const [school] = await db
    .insert(schools)
    .values({ name: `${FIXTURE} school` })
    .returning();
  schoolId = school.id;
  createdSchoolIds.push(schoolId);

  const studentRows = await db
    .insert(students)
    .values([
      { givenName: "Ada", familyName: `${FIXTURE}-A`, schoolId },
      { givenName: "Grace", familyName: `${FIXTURE}-B`, schoolId },
    ])
    .returning();
  studentAId = studentRows[0].id;
  studentBId = studentRows[1].id;
  createdStudentIds.push(studentAId, studentBId);
});

afterAll(async () => {
  if (createdMeetingIds.length > 0) {
    await db
      .delete(meetings)
      .where(inArray(meetings.id, createdMeetingIds))
      .catch(() => {});
  }
  if (createdIepVersionIds.length > 0) {
    await db
      .delete(iepVersions)
      .where(inArray(iepVersions.id, createdIepVersionIds))
      .catch(() => {});
  }
  if (createdIepIds.length > 0) {
    await db.delete(ieps).where(inArray(ieps.id, createdIepIds)).catch(() => {});
  }
  if (createdStudentIds.length > 0) {
    await db
      .delete(students)
      .where(inArray(students.id, createdStudentIds))
      .catch(() => {});
  }
  if (createdSchoolIds.length > 0) {
    await db
      .delete(schools)
      .where(inArray(schools.id, createdSchoolIds))
      .catch(() => {});
  }
  await client.end({ timeout: 2 });
});

describe("iep queries (integration)", () => {
  it("createIep + getIep round-trip", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    expect(iep.studentId).toBe(studentAId);

    const fetched = await getIep(db, iep.id);
    expect(fetched?.id).toBe(iep.id);
  });

  it("createIepVersion stores the initial ARD snapshot as JSONB", async () => {
    const iep = await createIep(db, { studentId: studentBId });
    createdIepIds.push(iep.id);

    const snapshot = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });

    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      approvalState: "draft",
      currentSnapshot: snapshot as never,
    });
    createdIepVersionIds.push(version.id);

    const fetched = await getIepVersion(db, version.id);
    expect(fetched?.versionNumber).toBe(1);
    expect(fetched?.approvalState).toBe("draft");
    expect(fetched?.currentSnapshot).toBeDefined();
  });

  it("iep_versions UNIQUE (iepId, versionNumber) rejects duplicates", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const v1 = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(v1.id);

    await expect(
      createIepVersion(db, {
        iepId: iep.id,
        versionNumber: 1,
        currentSnapshot: snap as never,
      }),
    ).rejects.toThrow();
  });

  it("updateIepVersionSnapshot persists a new snapshot + can patch approvalState", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(version.id);

    const updated = await updateIepVersionSnapshot(
      db,
      version.id,
      { hello: "world" },
      { approvalState: "in_review" },
    );
    expect(updated?.approvalState).toBe("in_review");
    expect(updated?.currentSnapshot).toEqual({ hello: "world" });
    expect(updated!.updatedAt.getTime()).toBeGreaterThan(
      version.updatedAt.getTime() - 1000,
    );
  });

  it("listIepsForStudents returns the latest version per IEP", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const v1 = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    const v2 = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 2,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(v1.id, v2.id);

    const out = await listIepsForStudents(db, [studentAId]);
    const ours = out.filter((r) => r.iep.id === iep.id);
    expect(ours).toHaveLength(1);
    expect(ours[0].version.id).toBe(v2.id);
    expect(ours[0].version.versionNumber).toBe(2);
  });

  it("listIepsForStudents returns empty array on empty input", async () => {
    expect(await listIepsForStudents(db, [])).toEqual([]);
  });

  it("createMeeting + listMeetingsForIepVersion round-trip; updateMeeting patches", async () => {
    const iep = await createIep(db, { studentId: studentBId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(version.id);

    const meeting = await createMeeting(db, {
      iepVersionId: version.id,
      subtype: "annual",
    });
    createdMeetingIds.push(meeting.id);
    expect(meeting.iepVersionId).toBe(version.id);
    expect(meeting.subtype).toBe("annual");
    expect(meeting.noticeSentAt).toBeNull();

    const listed = await listMeetingsForIepVersion(db, version.id);
    expect(listed.find((m) => m.id === meeting.id)).toBeDefined();

    const patched = await updateMeeting(db, meeting.id, {
      noticeSentAt: new Date("2026-05-13T00:00:00Z"),
    });
    expect(patched?.noticeSentAt?.toISOString()).toBe(
      "2026-05-13T00:00:00.000Z",
    );
  });

  it("list helpers round-trip goals / supports / service_plans", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(version.id);

    await db.insert(goals).values([
      {
        iepVersionId: version.id,
        domain: "reading",
        statement: "Goal A statement",
        baseline: "30%",
        target: "80%",
        measurementMethod: "weekly probe",
        metadata: {
          fields: {
            timeframe: "by year-end",
            conditions: "given a passage",
            behavior: "identifies the main idea",
            criterion: "with 80% accuracy",
          },
        },
      },
      {
        iepVersionId: version.id,
        domain: "math",
        statement: "Goal B statement",
        // intentionally incomplete — baseline / target null
        metadata: {},
      },
    ]);

    await db.insert(supportObligations).values({
      iepVersionId: version.id,
      supportType: "accommodation",
      description: "Extended time on assessments",
    });

    await db.insert(servicePlans).values({
      iepVersionId: version.id,
      serviceType: "special_education",
      minutes: 60,
      frequency: "weekly",
    });

    const fetchedGoals = await listGoalsForIepVersion(db, version.id);
    expect(fetchedGoals.length).toBe(2);
    expect(fetchedGoals[0].domain).toBe("reading");

    const fetchedSupports = await listSupportsForIepVersion(db, version.id);
    expect(fetchedSupports.length).toBe(1);
    expect(fetchedSupports[0].supportType).toBe("accommodation");

    const fetchedServices = await listServicePlansForIepVersion(db, version.id);
    expect(fetchedServices.length).toBe(1);
    expect(fetchedServices[0].minutes).toBe(60);
  });

  it("cascade-delete: removing an iep_version removes its goals/supports/services", async () => {
    const iep = await createIep(db, { studentId: studentBId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    // Don't push to createdIepVersionIds — we're deleting it explicitly.

    await db.insert(goals).values({
      iepVersionId: version.id,
      domain: "reading",
      statement: "child goal",
      metadata: {},
    });
    await db.insert(supportObligations).values({
      iepVersionId: version.id,
      supportType: "accommodation",
      description: "child support",
    });
    await db.insert(servicePlans).values({
      iepVersionId: version.id,
      serviceType: "special_education",
    });

    expect((await listGoalsForIepVersion(db, version.id)).length).toBe(1);

    await db.delete(iepVersions).where(eq(iepVersions.id, version.id));

    expect((await listGoalsForIepVersion(db, version.id)).length).toBe(0);
    expect((await listSupportsForIepVersion(db, version.id)).length).toBe(0);
    expect((await listServicePlansForIepVersion(db, version.id)).length).toBe(0);
  });

  it("createGoal + getGoal round-trip; metadata.fields persists as JSONB", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(version.id);

    const goal = await createGoal(db, {
      iepVersionId: version.id,
      domain: "reading",
      statement: "Read with comprehension.",
      baseline: "30%",
      target: "80%",
      measurementMethod: "weekly probe",
      metadata: {
        fields: {
          timeframe: "by year-end",
          conditions: "given a passage",
          behavior: "identifies main idea",
          criterion: "80% accuracy",
        },
      },
    });
    expect(goal.iepVersionId).toBe(version.id);
    expect(goal.domain).toBe("reading");

    const fetched = await getGoal(db, goal.id);
    expect(fetched?.id).toBe(goal.id);
    expect(
      (fetched?.metadata as { fields?: { timeframe?: string } })?.fields
        ?.timeframe,
    ).toBe("by year-end");
  });

  it("updateGoal with the correct expectedUpdatedAt succeeds and advances updated_at", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(version.id);

    const goal = await createGoal(db, {
      iepVersionId: version.id,
      domain: "math",
      statement: "Math fluency.",
      metadata: {},
    });
    // updated_at is set to now() at insert; pass it as the expected stamp.
    const result = await updateGoal(
      db,
      goal.id,
      { baseline: "40%", target: "85%" },
      goal.updatedAt,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.goal.baseline).toBe("40%");
      expect(result.goal.target).toBe("85%");
      expect(result.goal.updatedAt.getTime()).toBeGreaterThan(
        goal.updatedAt.getTime(),
      );
    }
  });

  it("updateGoal returns 'stale' when expectedUpdatedAt doesn't match (concurrent edit)", async () => {
    const iep = await createIep(db, { studentId: studentAId });
    createdIepIds.push(iep.id);

    const snap = initialArdSnapshot({
      meetingId: "00000000-0000-0000-0000-000000000000",
      subtype: "annual",
    });
    const version = await createIepVersion(db, {
      iepId: iep.id,
      versionNumber: 1,
      currentSnapshot: snap as never,
    });
    createdIepVersionIds.push(version.id);

    const goal = await createGoal(db, {
      iepVersionId: version.id,
      domain: "social",
      statement: "Social skills.",
      metadata: {},
    });
    // Forge an "old" expected stamp 5 minutes earlier than the real one.
    const fakeOld = new Date(goal.updatedAt.getTime() - 5 * 60_000);
    const result = await updateGoal(db, goal.id, { baseline: "X" }, fakeOld);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("stale");
  });

  it("updateGoal returns 'not_found' for a missing id", async () => {
    const result = await updateGoal(
      db,
      "00000000-0000-0000-0000-000000000000",
      { baseline: "X" },
      new Date(),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("not_found");
  });
});
