import { asc, eq } from "drizzle-orm";
import type { Database } from "../client";
import { type Classroom, classrooms } from "../schema/classroom";
import { type School, schools } from "../schema/school";

export async function listSchools(db: Database): Promise<School[]> {
  return db.select().from(schools).orderBy(asc(schools.name));
}

export type ListClassroomsOptions = {
  schoolId?: string;
};

export async function listClassrooms(
  db: Database,
  opts: ListClassroomsOptions = {},
): Promise<Classroom[]> {
  return db
    .select()
    .from(classrooms)
    .where(opts.schoolId ? eq(classrooms.schoolId, opts.schoolId) : undefined)
    .orderBy(asc(classrooms.name));
}
