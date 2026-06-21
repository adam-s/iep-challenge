import { and, asc, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  type DisciplineIncident,
  disciplineIncidents,
  type IaesPlacement,
  iaesPlacements,
  type ManifestationDetermination,
  manifestationDeterminations,
  type NewDisciplineIncident,
  type NewIaesPlacement,
  type NewManifestationDetermination,
  type NewRestraintIncident,
  type RestraintIncident,
  restraintIncidents,
} from "../schema/discipline";

// Discipline queries — incidents, MDRs, IAES placements, and restraint
// events. Each helper is rights-agnostic; the call site adds the
// canSeeStudent gate via @iep/domain/rights.

// ───── Incidents ─────────────────────────────────────────────────────

export async function listIncidentsForStudent(
  db: Database,
  studentId: string,
  schoolYear?: string,
): Promise<DisciplineIncident[]> {
  const where = schoolYear
    ? and(
        eq(disciplineIncidents.studentId, studentId),
        eq(disciplineIncidents.schoolYear, schoolYear),
      )
    : eq(disciplineIncidents.studentId, studentId);
  return db
    .select()
    .from(disciplineIncidents)
    .where(where)
    .orderBy(desc(disciplineIncidents.incidentDate));
}

export async function listIncidentsForStudents(
  db: Database,
  studentIds: string[],
): Promise<DisciplineIncident[]> {
  if (studentIds.length === 0) return [];
  return db
    .select()
    .from(disciplineIncidents)
    .where(inArray(disciplineIncidents.studentId, studentIds))
    .orderBy(desc(disciplineIncidents.incidentDate));
}

export async function createIncident(
  db: Database,
  input: NewDisciplineIncident,
): Promise<DisciplineIncident> {
  const [row] = await db.insert(disciplineIncidents).values(input).returning();
  return row;
}

// Sums duration_school_days for a student's incidents in the given
// school year. Used to seed the cumulative-day counter before recording
// a new incident.
export async function sumRemovalDaysForStudent(
  db: Database,
  studentId: string,
  schoolYear: string,
): Promise<number> {
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${disciplineIncidents.durationSchoolDays}), 0)::int`,
    })
    .from(disciplineIncidents)
    .where(
      and(
        eq(disciplineIncidents.studentId, studentId),
        eq(disciplineIncidents.schoolYear, schoolYear),
      ),
    );
  return row?.total ?? 0;
}

// ───── Manifestation determinations ──────────────────────────────────

export async function getManifestation(
  db: Database,
  id: string,
): Promise<ManifestationDetermination | undefined> {
  const [row] = await db
    .select()
    .from(manifestationDeterminations)
    .where(eq(manifestationDeterminations.id, id))
    .limit(1);
  return row;
}

export async function listPendingManifestations(
  db: Database,
  studentIds: string[],
): Promise<ManifestationDetermination[]> {
  if (studentIds.length === 0) return [];
  return db
    .select()
    .from(manifestationDeterminations)
    .where(
      and(
        inArray(manifestationDeterminations.studentId, studentIds),
        eq(manifestationDeterminations.outcome, "pending"),
      ),
    )
    .orderBy(asc(manifestationDeterminations.deadlineAt));
}

export async function listAllManifestationsForStudents(
  db: Database,
  studentIds: string[],
): Promise<ManifestationDetermination[]> {
  if (studentIds.length === 0) return [];
  return db
    .select()
    .from(manifestationDeterminations)
    .where(inArray(manifestationDeterminations.studentId, studentIds))
    .orderBy(desc(manifestationDeterminations.placementChangeDecisionAt));
}

export async function createManifestation(
  db: Database,
  input: NewManifestationDetermination,
): Promise<ManifestationDetermination> {
  const [row] = await db
    .insert(manifestationDeterminations)
    .values(input)
    .returning();
  return row;
}

export async function updateManifestation(
  db: Database,
  id: string,
  patch: Partial<NewManifestationDetermination>,
): Promise<ManifestationDetermination | undefined> {
  const [row] = await db
    .update(manifestationDeterminations)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(manifestationDeterminations.id, id))
    .returning();
  return row;
}

// ───── IAES placements ───────────────────────────────────────────────

export async function getIaesPlacement(
  db: Database,
  id: string,
): Promise<IaesPlacement | undefined> {
  const [row] = await db
    .select()
    .from(iaesPlacements)
    .where(eq(iaesPlacements.id, id))
    .limit(1);
  return row;
}

export async function listActiveIaesPlacements(
  db: Database,
  studentIds: string[],
  asOf: Date,
): Promise<IaesPlacement[]> {
  if (studentIds.length === 0) return [];
  const todayIso = toIsoDate(asOf);
  const rows = await db
    .select()
    .from(iaesPlacements)
    .where(inArray(iaesPlacements.studentId, studentIds))
    .orderBy(asc(iaesPlacements.endDate));
  return rows.filter(
    (r) =>
      r.actualEndDate == null &&
      r.endDate >= todayIso &&
      r.startDate <= todayIso,
  );
}

export async function createIaesPlacement(
  db: Database,
  input: NewIaesPlacement,
): Promise<IaesPlacement> {
  const [row] = await db.insert(iaesPlacements).values(input).returning();
  return row;
}

export async function updateIaesPlacement(
  db: Database,
  id: string,
  patch: Partial<NewIaesPlacement>,
): Promise<IaesPlacement | undefined> {
  const [row] = await db
    .update(iaesPlacements)
    .set(patch)
    .where(eq(iaesPlacements.id, id))
    .returning();
  return row;
}

// ───── Restraint incidents ───────────────────────────────────────────

export async function getRestraint(
  db: Database,
  id: string,
): Promise<RestraintIncident | undefined> {
  const [row] = await db
    .select()
    .from(restraintIncidents)
    .where(eq(restraintIncidents.id, id))
    .limit(1);
  return row;
}

export async function listRecentRestraints(
  db: Database,
  studentIds: string[],
  asOf: Date,
  sinceDays = 7,
): Promise<RestraintIncident[]> {
  if (studentIds.length === 0) return [];
  const since = new Date(asOf.getTime() - sinceDays * 86_400_000);
  return db
    .select()
    .from(restraintIncidents)
    .where(
      and(
        inArray(restraintIncidents.studentId, studentIds),
        gte(restraintIncidents.occurredAt, since),
      ),
    )
    .orderBy(desc(restraintIncidents.occurredAt));
}

export async function listRestraintsForStudent(
  db: Database,
  studentId: string,
): Promise<RestraintIncident[]> {
  return db
    .select()
    .from(restraintIncidents)
    .where(eq(restraintIncidents.studentId, studentId))
    .orderBy(desc(restraintIncidents.occurredAt));
}

export async function createRestraint(
  db: Database,
  input: NewRestraintIncident,
): Promise<RestraintIncident> {
  const [row] = await db.insert(restraintIncidents).values(input).returning();
  return row;
}

export async function updateRestraint(
  db: Database,
  id: string,
  patch: Partial<NewRestraintIncident>,
): Promise<RestraintIncident | undefined> {
  const [row] = await db
    .update(restraintIncidents)
    .set(patch)
    .where(eq(restraintIncidents.id, id))
    .returning();
  return row;
}

function toIsoDate(d: Date): string {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    .toISOString()
    .slice(0, 10);
}

// Per-student advisory lock for the cumulative-day + MDR-spawn flow.
// Auto-releases at tx commit/abort. Two concurrent createIncident
// calls for the same student serialize through this; calls for
// different students do not block each other.
export async function acquireStudentDisciplineLock(
  db: Database,
  studentId: string,
  schoolYear: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext(${studentId} || '|' || ${schoolYear}))`,
  );
}

// Conditional sign — UPDATE only when outcome is still pending. Returns
// the new row if the precondition held, undefined otherwise. The WHERE
// clause makes the precondition part of the UPDATE itself, so concurrent
// callers can't both succeed: Postgres serializes the row write, and the
// second caller's WHERE evaluates against the post-first state.
export async function updatePendingManifestation(
  db: Database,
  id: string,
  patch: Partial<NewManifestationDetermination>,
): Promise<ManifestationDetermination | undefined> {
  const [row] = await db
    .update(manifestationDeterminations)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(manifestationDeterminations.id, id),
        eq(manifestationDeterminations.outcome, "pending"),
      ),
    )
    .returning();
  return row;
}

// Conditional close — UPDATE only when actualEndDate is still null.
export async function closeOpenIaesPlacement(
  db: Database,
  id: string,
  actualEndDate: string,
): Promise<IaesPlacement | undefined> {
  const [row] = await db
    .update(iaesPlacements)
    .set({ actualEndDate })
    .where(
      and(
        eq(iaesPlacements.id, id),
        isNull(iaesPlacements.actualEndDate),
      ),
    )
    .returning();
  return row;
}

// Conditional document — UPDATE only when teaFormatDocumented is false.
export async function documentPendingRestraint(
  db: Database,
  id: string,
  patch: Partial<NewRestraintIncident>,
): Promise<RestraintIncident | undefined> {
  const [row] = await db
    .update(restraintIncidents)
    .set(patch)
    .where(
      and(
        eq(restraintIncidents.id, id),
        eq(restraintIncidents.teaFormatDocumented, false),
      ),
    )
    .returning();
  return row;
}
