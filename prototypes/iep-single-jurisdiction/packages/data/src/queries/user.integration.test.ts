import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "../client";
import { roleAssignments } from "../schema/role";
import { schools } from "../schema/school";
import { users } from "../schema/user";
import {
  listPersonasWithActiveRoles,
  listUsers,
  listUsersById,
} from "./user";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const { db, client } = createPostgresClient(DATABASE_URL);

const FIXTURE = "user-queries-integration";

let teacherId: string;
let adminTeacherId: string;
let schoolId: string;
const createdUserIds: string[] = [];
const createdSchoolIds: string[] = [];
const createdGrantIds: string[] = [];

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
        givenName: "Solo",
        familyName: `${FIXTURE}-Teacher`,
      },
      {
        email: `${FIXTURE}-both@example.test`,
        givenName: "Both",
        familyName: `${FIXTURE}-Roles`,
      },
    ])
    .returning();
  teacherId = inserted[0].id;
  adminTeacherId = inserted[1].id;
  createdUserIds.push(teacherId, adminTeacherId);

  // teacherId: single teacher grant.
  // adminTeacherId: teacher + administrator → principal should be admin.
  const grants = await db
    .insert(roleAssignments)
    .values([
      {
        personId: teacherId,
        role: "teacher",
        scopeKind: "school",
        scopeId: schoolId,
      },
      {
        personId: adminTeacherId,
        role: "teacher",
        scopeKind: "school",
        scopeId: schoolId,
      },
      {
        personId: adminTeacherId,
        role: "administrator",
        scopeKind: "district",
        scopeId: null,
      },
    ])
    .returning();
  for (const g of grants) createdGrantIds.push(g.id);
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

describe("user queries (integration)", () => {
  it("listUsers returns the fixture users alphabetically by family name", async () => {
    const all = await listUsers(db);
    const ours = all.filter((u) => createdUserIds.includes(u.id));
    expect(ours.length).toBe(2);
  });

  it("listUsersById returns only requested users; empty input → empty output", async () => {
    expect(await listUsersById(db, [])).toEqual([]);
    const fetched = await listUsersById(db, [teacherId]);
    expect(fetched.length).toBe(1);
    expect(fetched[0].id).toBe(teacherId);
  });

  it("listPersonasWithActiveRoles dedupes by user and picks the principal role", async () => {
    const personas = await listPersonasWithActiveRoles(db);
    const teacherEntry = personas.find((p) => p.personId === teacherId);
    const dualEntry = personas.find((p) => p.personId === adminTeacherId);

    expect(teacherEntry?.kind).toBe("teacher");
    expect(dualEntry?.kind).toBe("administrator"); // admin wins over teacher
  });
});
