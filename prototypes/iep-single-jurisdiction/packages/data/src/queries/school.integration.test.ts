import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "../client";
import { classrooms } from "../schema/classroom";
import { schools } from "../schema/school";
import { listClassrooms, listSchools } from "./school";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const { db, client } = createPostgresClient(DATABASE_URL);

const FIXTURE = "school-queries-integration";

let schoolAId: string;
let schoolBId: string;
const createdSchoolIds: string[] = [];
const createdClassroomIds: string[] = [];

beforeAll(async () => {
  const schoolRows = await db
    .insert(schools)
    .values([
      { name: `${FIXTURE} A` },
      { name: `${FIXTURE} B` },
    ])
    .returning();
  schoolAId = schoolRows[0].id;
  schoolBId = schoolRows[1].id;
  createdSchoolIds.push(schoolAId, schoolBId);

  const classroomRows = await db
    .insert(classrooms)
    .values([
      { name: `${FIXTURE} A-1`, schoolId: schoolAId },
      { name: `${FIXTURE} A-2`, schoolId: schoolAId },
      { name: `${FIXTURE} B-1`, schoolId: schoolBId },
    ])
    .returning();
  for (const c of classroomRows) createdClassroomIds.push(c.id);
});

afterAll(async () => {
  if (createdClassroomIds.length > 0) {
    await db
      .delete(classrooms)
      .where(inArray(classrooms.id, createdClassroomIds))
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

describe("school queries (integration)", () => {
  it("listSchools includes the fixture rows", async () => {
    const all = await listSchools(db);
    expect(all.find((s) => s.id === schoolAId)).toBeDefined();
    expect(all.find((s) => s.id === schoolBId)).toBeDefined();
  });

  it("listClassrooms filters by school when schoolId is passed", async () => {
    const a = await listClassrooms(db, { schoolId: schoolAId });
    const onlyOurs = a.filter((c) => createdClassroomIds.includes(c.id));
    expect(onlyOurs.length).toBe(2);
    expect(onlyOurs.every((c) => c.schoolId === schoolAId)).toBe(true);

    const b = await listClassrooms(db, { schoolId: schoolBId });
    const onlyOursB = b.filter((c) => createdClassroomIds.includes(c.id));
    expect(onlyOursB.length).toBe(1);
  });

  it("listClassrooms with no filter returns rows from both schools", async () => {
    const all = await listClassrooms(db);
    const ours = all.filter((c) => createdClassroomIds.includes(c.id));
    expect(ours.length).toBe(3);
  });
});
