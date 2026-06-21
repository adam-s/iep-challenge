import { deriveVisibility } from "@iep/domain/rights";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "../client";
import { classrooms } from "../schema/classroom";
import { graphEdges } from "../schema/graph";
import { roleAssignments } from "../schema/role";
import { schools } from "../schema/school";
import { students } from "../schema/student";
import { users } from "../schema/user";
import {
  insertEdge,
  insertEdges,
  loadActingPersona,
  loadActiveEdges,
  loadActiveRoles,
  selectPrincipalRole,
} from "./rights";

// Integration tests — require `pnpm db:up && pnpm db:migrate`. Each test
// reads/writes against fixture rows created in beforeAll; afterAll cleans
// up by ID. No truncation, no global state.

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const { db, client } = createPostgresClient(DATABASE_URL);

let schoolId: string;
let sectionAId: string;
let sectionBId: string;
let studentAdamId: string;
let studentBellaId: string;
let teacherLeeId: string;
let caseManagerPatelId: string;
let iepVersionAdam: string;
let iepVersionBella: string;
const createdEdgeIds: string[] = [];
const createdUserIds: string[] = [];
const createdStudentIds: string[] = [];
const createdClassroomIds: string[] = [];
const createdSchoolIds: string[] = [];
const createdRoleAssignmentIds: string[] = [];

const FIXTURE = "rights-integration";

beforeAll(async () => {
  iepVersionAdam = crypto.randomUUID();
  iepVersionBella = crypto.randomUUID();

  const [school] = await db
    .insert(schools)
    .values({ name: `${FIXTURE} school` })
    .returning();
  schoolId = school.id;
  createdSchoolIds.push(schoolId);

  const sectionRows = await db
    .insert(classrooms)
    .values([
      { name: `${FIXTURE} section A`, schoolId },
      { name: `${FIXTURE} section B`, schoolId },
    ])
    .returning();
  sectionAId = sectionRows[0].id;
  sectionBId = sectionRows[1].id;
  createdClassroomIds.push(sectionAId, sectionBId);

  const studentRows = await db
    .insert(students)
    .values([
      { givenName: "Adam", familyName: `${FIXTURE}-Apple`, schoolId },
      { givenName: "Bella", familyName: `${FIXTURE}-Brook`, schoolId },
    ])
    .returning();
  studentAdamId = studentRows[0].id;
  studentBellaId = studentRows[1].id;
  createdStudentIds.push(studentAdamId, studentBellaId);

  const userRows = await db
    .insert(users)
    .values([
      {
        email: `${FIXTURE}-lee@example.test`,
        givenName: "Ms.",
        familyName: "Lee",
      },
      {
        email: `${FIXTURE}-patel@example.test`,
        givenName: "Mr.",
        familyName: "Patel",
      },
    ])
    .returning();
  teacherLeeId = userRows[0].id;
  caseManagerPatelId = userRows[1].id;
  createdUserIds.push(teacherLeeId, caseManagerPatelId);
});

afterAll(async () => {
  if (createdEdgeIds.length > 0) {
    await db
      .delete(graphEdges)
      .where(inArray(graphEdges.id, createdEdgeIds))
      .catch(() => {});
  }
  if (createdRoleAssignmentIds.length > 0) {
    await db
      .delete(roleAssignments)
      .where(inArray(roleAssignments.id, createdRoleAssignmentIds))
      .catch(() => {});
  }
  if (createdStudentIds.length > 0) {
    await db
      .delete(students)
      .where(inArray(students.id, createdStudentIds))
      .catch(() => {});
  }
  if (createdClassroomIds.length > 0) {
    await db
      .delete(classrooms)
      .where(inArray(classrooms.id, createdClassroomIds))
      .catch(() => {});
  }
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds)).catch(() => {});
  }
  if (createdSchoolIds.length > 0) {
    await db
      .delete(schools)
      .where(inArray(schools.id, createdSchoolIds))
      .catch(() => {});
  }
  await client.end({ timeout: 2 });
});

describe("rights queries (integration)", () => {
  it("insertEdge round-trips a TEACHES edge through the wire", async () => {
    const edge = await insertEdge(db, {
      predicate: "TEACHES",
      subjectKind: "person",
      subjectId: teacherLeeId,
      objectKind: "section",
      objectId: sectionAId,
    });
    createdEdgeIds.push(edge.id);

    expect(edge.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(edge.predicate).toBe("TEACHES");
    expect(edge.subjectKind).toBe("person");
    expect(edge.objectKind).toBe("section");
    expect(edge.derived).toBe(false);
    expect(edge.sourceBasis).toBe("manual");
  });

  it("insertEdges bulk-inserts and reports row count", async () => {
    const count = await insertEdges(db, [
      {
        predicate: "ENROLLED_IN",
        subjectKind: "student",
        subjectId: studentAdamId,
        objectKind: "section",
        objectId: sectionAId,
      },
      {
        predicate: "ENROLLED_IN",
        subjectKind: "student",
        subjectId: studentBellaId,
        objectKind: "section",
        objectId: sectionAId,
      },
    ]);
    expect(count).toBe(2);
    const rows = await db
      .select()
      .from(graphEdges)
      .where(inArray(graphEdges.objectId, [sectionAId]));
    for (const row of rows) {
      if (row.predicate === "ENROLLED_IN") createdEdgeIds.push(row.id);
    }
  });

  it("graph_edges UNIQUE constraint blocks duplicate stored edges (NULLS NOT DISTINCT)", async () => {
    // The first TEACHES (Lee → sectionA) was inserted in an earlier test.
    // A second identical row should violate the canonical-identity index,
    // even though scope_kind / scope_id / start_at are all NULL — the
    // index is created NULLS NOT DISTINCT in the migration SQL.
    await expect(
      insertEdge(db, {
        predicate: "TEACHES",
        subjectKind: "person",
        subjectId: teacherLeeId,
        objectKind: "section",
        objectId: sectionAId,
      }),
    ).rejects.toThrow();
  });

  it("graph_edges temporal-validity CHECK rejects start_at > end_at", async () => {
    await expect(
      insertEdge(db, {
        predicate: "CASE_MANAGES",
        subjectKind: "person",
        subjectId: caseManagerPatelId,
        objectKind: "student",
        objectId: studentAdamId,
        startAt: new Date("2026-01-01T00:00:00Z"),
        endAt: new Date("2024-01-01T00:00:00Z"),
      }),
    ).rejects.toThrow();
  });

  it("loadActiveEdges returns currently-active stored edges", async () => {
    const edges = await loadActiveEdges(db);
    const teaches = edges.find(
      (e) =>
        e.predicate === "TEACHES" &&
        e.subjectId === teacherLeeId &&
        e.objectId === sectionAId,
    );
    expect(teaches).toBeDefined();
    const enrollAdam = edges.find(
      (e) =>
        e.predicate === "ENROLLED_IN" &&
        e.subjectId === studentAdamId &&
        e.objectId === sectionAId,
    );
    expect(enrollAdam).toBeDefined();
  });

  it("loadActiveEdges filters out derived edges even if they exist in the table", async () => {
    // Insert a derived MAY_VIEW edge directly through the table — the
    // public insertEdge helper accepts derived rows but the rights logic
    // must never see them. The v1 invariant is "derived edges aren't
    // stored at all"; this guards the defense-in-depth filter against
    // an accidental writer.
    const derived = await insertEdge(db, {
      predicate: "MAY_VIEW",
      subjectKind: "person",
      subjectId: teacherLeeId,
      objectKind: "student",
      objectId: studentBellaId,
      derived: true,
    });
    createdEdgeIds.push(derived.id);

    const edges = await loadActiveEdges(db);
    expect(edges.find((e) => e.id === derived.id)).toBeUndefined();
    expect(edges.every((e) => e.derived === false)).toBe(true);
  });

  it("loadActiveEdges filters out edges that ended before asOf", async () => {
    const expired = await insertEdge(db, {
      predicate: "CASE_MANAGES",
      subjectKind: "person",
      subjectId: caseManagerPatelId,
      objectKind: "student",
      objectId: studentBellaId,
      endAt: new Date("2020-01-01T00:00:00Z"),
    });
    createdEdgeIds.push(expired.id);

    const edgesNow = await loadActiveEdges(db);
    expect(edgesNow.find((e) => e.id === expired.id)).toBeUndefined();

    const edgesAtExpiry = await loadActiveEdges(
      db,
      new Date("2019-06-01T00:00:00Z"),
    );
    expect(edgesAtExpiry.find((e) => e.id === expired.id)).toBeDefined();
  });

  it("loadActingPersona returns null when no active role exists", async () => {
    const result = await loadActingPersona(db, teacherLeeId);
    expect(result).toBeNull();
  });

  it("role_assignments scope_id CHECK requires scope_id for non-district scopes", async () => {
    await expect(
      db
        .insert(roleAssignments)
        .values({
          personId: teacherLeeId,
          role: "teacher",
          scopeKind: "school",
          // scopeId intentionally omitted — must violate the CHECK.
        })
        .returning(),
    ).rejects.toThrow();
  });

  it("loadActiveRoles + selectPrincipalRole expose every active role and choose the principal", async () => {
    // Lee carries TWO active roles: teacher (section-scoped) + case_manager
    // (school-scoped). loadActiveRoles must return both; the principal is
    // case_manager (higher priority).
    const [teacherGrant, cmGrant] = await db
      .insert(roleAssignments)
      .values([
        {
          personId: teacherLeeId,
          role: "teacher",
          scopeKind: "section",
          scopeId: sectionAId,
        },
        {
          personId: teacherLeeId,
          role: "case_manager",
          scopeKind: "school",
          scopeId: schoolId,
        },
      ])
      .returning();
    createdRoleAssignmentIds.push(teacherGrant.id, cmGrant.id);

    const roles = await loadActiveRoles(db, teacherLeeId);
    const kinds = roles.map((r) => r.role).sort();
    expect(kinds).toEqual(["case_manager", "teacher"]);

    expect(selectPrincipalRole(roles.map((r) => r.role))).toBe(
      "case_manager",
    );
    expect(selectPrincipalRole([])).toBeNull();
    expect(selectPrincipalRole(["teacher"])).toBe("teacher");
    expect(selectPrincipalRole(["guardian", "administrator"])).toBe(
      "administrator",
    );

    const persona = await loadActingPersona(db, teacherLeeId);
    expect(persona).not.toBeNull();
    expect(persona?.kind).toBe("case_manager");
    expect(persona?.personId).toBe(teacherLeeId);
  });

  it("end-to-end: insert a teacher persona's edges and assert deriveVisibility reflects the live graph", async () => {
    // Lee's principal role from the previous test is case_manager, but
    // for this assertion we materialize a teacher persona directly to
    // verify deriveVisibility against the stored TEACHES / ENROLLED_IN
    // edges.
    const teacherPersona = {
      personId: teacherLeeId,
      displayName: "Ms. Lee",
      kind: "teacher" as const,
    };
    const edges = await loadActiveEdges(db);
    const scope = deriveVisibility(teacherPersona, edges);

    expect(scope.sectionIds.has(sectionAId)).toBe(true);
    expect(scope.sectionIds.has(sectionBId)).toBe(false);
    expect(scope.studentIds.has(studentAdamId)).toBe(true);
    expect(scope.studentIds.has(studentBellaId)).toBe(true);
  });
});
