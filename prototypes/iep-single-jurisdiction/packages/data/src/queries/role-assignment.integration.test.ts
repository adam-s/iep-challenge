import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "../client";
import { roleAssignments } from "../schema/role";
import { schools } from "../schema/school";
import { users } from "../schema/user";
import {
  createRoleAssignment,
  endRoleAssignment,
  getRoleAssignment,
  listRoleAssignments,
} from "./role-assignment";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const { db, client } = createPostgresClient(DATABASE_URL);

const FIXTURE = "role-assignment-integration";

let schoolId: string;
let teacherId: string;
let adminId: string;
const createdGrantIds: string[] = [];
const createdUserIds: string[] = [];
const createdSchoolIds: string[] = [];

beforeAll(async () => {
  const [school] = await db
    .insert(schools)
    .values({ name: `${FIXTURE} school` })
    .returning();
  schoolId = school.id;
  createdSchoolIds.push(schoolId);

  const inserted = await db
    .insert(users)
    .values([
      {
        email: `${FIXTURE}-teacher@example.test`,
        givenName: "Tina",
        familyName: "Teacher",
      },
      {
        email: `${FIXTURE}-admin@example.test`,
        givenName: "Andy",
        familyName: "Admin",
      },
    ])
    .returning();
  teacherId = inserted[0].id;
  adminId = inserted[1].id;
  createdUserIds.push(teacherId, adminId);
});

afterAll(async () => {
  if (createdGrantIds.length > 0) {
    await db
      .delete(roleAssignments)
      .where(inArray(roleAssignments.id, createdGrantIds))
      .catch(() => {});
  }
  if (createdUserIds.length > 0) {
    await db
      .delete(users)
      .where(inArray(users.id, createdUserIds))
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

describe("role-assignment queries (integration)", () => {
  it("createRoleAssignment round-trips a teacher grant", async () => {
    const grant = await createRoleAssignment(db, {
      personId: teacherId,
      role: "teacher",
      scopeKind: "school",
      scopeId: schoolId,
    });
    createdGrantIds.push(grant.id);

    expect(grant.role).toBe("teacher");
    expect(grant.scopeKind).toBe("school");
    expect(grant.scopeId).toBe(schoolId);
    expect(grant.endAt).toBeNull();

    const fetched = await getRoleAssignment(db, grant.id);
    expect(fetched?.id).toBe(grant.id);
  });

  it("createRoleAssignment accepts a district grant with null scope_id", async () => {
    const grant = await createRoleAssignment(db, {
      personId: adminId,
      role: "administrator",
      scopeKind: "district",
      scopeId: null,
    });
    createdGrantIds.push(grant.id);

    expect(grant.role).toBe("administrator");
    expect(grant.scopeId).toBeNull();
  });

  it("listRoleAssignments with activeOnly filters out ended grants", async () => {
    const expired = await createRoleAssignment(db, {
      personId: teacherId,
      role: "case_manager",
      scopeKind: "school",
      scopeId: schoolId,
      endAt: new Date("2020-01-01T00:00:00Z"),
    });
    createdGrantIds.push(expired.id);

    const all = await listRoleAssignments(db, { personId: teacherId });
    expect(all.find((r) => r.id === expired.id)).toBeDefined();

    const active = await listRoleAssignments(db, {
      personId: teacherId,
      activeOnly: true,
    });
    expect(active.find((r) => r.id === expired.id)).toBeUndefined();
  });

  it("endRoleAssignment stamps end_at and is reflected in activeOnly filter", async () => {
    const grant = await createRoleAssignment(db, {
      personId: adminId,
      role: "auditor",
      scopeKind: "district",
      scopeId: null,
    });
    createdGrantIds.push(grant.id);

    const beforeActive = await listRoleAssignments(db, {
      personId: adminId,
      activeOnly: true,
    });
    expect(beforeActive.find((r) => r.id === grant.id)).toBeDefined();

    const ended = await endRoleAssignment(db, grant.id);
    expect(ended?.endAt).not.toBeNull();

    const afterActive = await listRoleAssignments(db, {
      personId: adminId,
      activeOnly: true,
    });
    expect(afterActive.find((r) => r.id === grant.id)).toBeUndefined();
  });
});
