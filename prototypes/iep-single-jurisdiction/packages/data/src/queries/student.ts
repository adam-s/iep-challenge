import { asc, eq, inArray } from "drizzle-orm";
import type { Database } from "../client";
import {
  type NewStudent,
  type Student,
  students,
} from "../schema/student";

export type ListStudentsOptions = {
  limit?: number;
  offset?: number;
  schoolId?: string;
};

export async function listStudents(
  db: Database,
  opts: ListStudentsOptions = {},
): Promise<Student[]> {
  const { limit = 50, offset = 0, schoolId } = opts;
  return db
    .select()
    .from(students)
    .where(schoolId ? eq(students.schoolId, schoolId) : undefined)
    .orderBy(asc(students.familyName), asc(students.givenName))
    .limit(limit)
    .offset(offset);
}

export async function getStudent(
  db: Database,
  id: string,
): Promise<Student | undefined> {
  const rows = await db.select().from(students).where(eq(students.id, id));
  return rows[0];
}

export async function createStudent(
  db: Database,
  input: NewStudent,
): Promise<Student> {
  const [row] = await db.insert(students).values(input).returning();
  return row;
}

export async function updateStudent(
  db: Database,
  id: string,
  patch: Partial<NewStudent>,
): Promise<Student | undefined> {
  const [row] = await db
    .update(students)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(students.id, id))
    .returning();
  return row;
}

export async function deleteStudent(db: Database, id: string): Promise<void> {
  await db.delete(students).where(eq(students.id, id));
}

export async function listStudentsById(
  db: Database,
  ids: string[],
): Promise<Student[]> {
  if (ids.length === 0) return [];
  return db.select().from(students).where(inArray(students.id, ids));
}
