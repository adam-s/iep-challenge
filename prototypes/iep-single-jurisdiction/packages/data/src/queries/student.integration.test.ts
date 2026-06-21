import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPostgresClient } from "../client";
import { schools } from "../schema/school";
import {
  createStudent,
  deleteStudent,
  getStudent,
  listStudents,
  updateStudent,
} from "./student";

// Integration test — requires the iep_app Postgres to be running.
// Run `pnpm db:up && pnpm db:migrate` before `pnpm test`. Each test
// inserts and deletes its own data; cleanup runs in afterAll.

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5438/iep_app";

const { db, client } = createPostgresClient(DATABASE_URL);

let schoolAId: string;
let schoolBId: string;
const createdStudentIds: string[] = [];

beforeAll(async () => {
  const inserted = await db
    .insert(schools)
    .values([
      { name: "Test School A — integration suite" },
      { name: "Test School B — integration suite" },
    ])
    .returning();
  schoolAId = inserted[0].id;
  schoolBId = inserted[1].id;
});

afterAll(async () => {
  if (createdStudentIds.length > 0) {
    for (const id of createdStudentIds) {
      await deleteStudent(db, id).catch(() => {});
    }
  }
  await db
    .delete(schools)
    .where(
      // delete only the rows we created
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (await import("drizzle-orm")).inArray(schools.id, [schoolAId, schoolBId]),
    )
    .catch(() => {});
  await client.end({ timeout: 2 });
});

describe("student queries (integration)", () => {
  it("createStudent inserts and returns the row with generated id + timestamps", async () => {
    const created = await createStudent(db, {
      givenName: "Aria",
      familyName: "Apple",
      grade: "3",
      schoolId: schoolAId,
    });
    createdStudentIds.push(created.id);

    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(created.givenName).toBe("Aria");
    expect(created.familyName).toBe("Apple");
    expect(created.grade).toBe("3");
    expect(created.schoolId).toBe(schoolAId);
    expect(created.createdAt).toBeInstanceOf(Date);
    expect(created.updatedAt).toBeInstanceOf(Date);
  });

  it("getStudent returns the previously-inserted row", async () => {
    const created = await createStudent(db, {
      givenName: "Bram",
      familyName: "Brook",
      schoolId: schoolAId,
    });
    createdStudentIds.push(created.id);

    const fetched = await getStudent(db, created.id);
    expect(fetched?.id).toBe(created.id);
    expect(fetched?.givenName).toBe("Bram");
  });

  it("getStudent returns undefined for a missing id", async () => {
    const fetched = await getStudent(
      db,
      "00000000-0000-0000-0000-000000000000",
    );
    expect(fetched).toBeUndefined();
  });

  it("listStudents returns rows ordered by family name then given name", async () => {
    const a = await createStudent(db, {
      givenName: "Zelda",
      familyName: "Zephyr",
      schoolId: schoolAId,
    });
    const b = await createStudent(db, {
      givenName: "Yara",
      familyName: "Zephyr",
      schoolId: schoolAId,
    });
    createdStudentIds.push(a.id, b.id);

    const list = await listStudents(db, { schoolId: schoolAId, limit: 100 });
    const zephyrs = list.filter((s) => s.familyName === "Zephyr");
    // Yara should appear before Zelda within the same family name.
    const yaraIdx = zephyrs.findIndex((s) => s.id === b.id);
    const zeldaIdx = zephyrs.findIndex((s) => s.id === a.id);
    expect(yaraIdx).toBeGreaterThanOrEqual(0);
    expect(zeldaIdx).toBeGreaterThan(yaraIdx);
  });

  it("listStudents({ schoolId }) returns ONLY students from that school — the Pass-1 regression test", async () => {
    // This is the C1 regression: prior to the Pass-1 fix, this call would
    // throw at runtime ("you can't apply where() after limit()").
    const inSchoolA = await createStudent(db, {
      givenName: "Mira",
      familyName: "Match",
      schoolId: schoolAId,
    });
    const inSchoolB = await createStudent(db, {
      givenName: "Nico",
      familyName: "NoMatch",
      schoolId: schoolBId,
    });
    createdStudentIds.push(inSchoolA.id, inSchoolB.id);

    const filteredA = await listStudents(db, { schoolId: schoolAId, limit: 200 });
    expect(filteredA.some((s) => s.id === inSchoolA.id)).toBe(true);
    expect(filteredA.some((s) => s.id === inSchoolB.id)).toBe(false);
    for (const row of filteredA) {
      expect(row.schoolId).toBe(schoolAId);
    }

    const filteredB = await listStudents(db, { schoolId: schoolBId, limit: 200 });
    expect(filteredB.some((s) => s.id === inSchoolB.id)).toBe(true);
    expect(filteredB.some((s) => s.id === inSchoolA.id)).toBe(false);
  });

  it("listStudents({}) returns rows across all schools (no filter)", async () => {
    const list = await listStudents(db, { limit: 500 });
    const schoolIds = new Set(list.map((s) => s.schoolId));
    expect(schoolIds.has(schoolAId)).toBe(true);
    expect(schoolIds.has(schoolBId)).toBe(true);
  });

  it("listStudents honors limit", async () => {
    const list = await listStudents(db, { limit: 1 });
    expect(list.length).toBeLessThanOrEqual(1);
  });

  it("updateStudent patches the row and bumps updatedAt", async () => {
    const created = await createStudent(db, {
      givenName: "Old",
      familyName: "Name",
      schoolId: schoolAId,
    });
    createdStudentIds.push(created.id);
    const originalUpdatedAt = created.updatedAt;

    // ensure the timestamp tick is observable
    await new Promise((r) => setTimeout(r, 25));

    const patched = await updateStudent(db, created.id, { givenName: "New" });
    expect(patched?.givenName).toBe("New");
    expect(patched?.familyName).toBe("Name");
    expect(patched?.updatedAt).not.toEqual(originalUpdatedAt);
  });

  it("deleteStudent removes the row", async () => {
    const created = await createStudent(db, {
      givenName: "Dee",
      familyName: "Lete",
      schoolId: schoolAId,
    });
    await deleteStudent(db, created.id);
    // Do not push to createdStudentIds — already gone.
    const after = await getStudent(db, created.id);
    expect(after).toBeUndefined();
  });
});
