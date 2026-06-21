import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  approvalStateEnum,
  type Goal,
  goals,
  type Iep,
  type IepVersion,
  type Meeting,
  type NewIep,
  type NewIepVersion,
  type NewMeeting,
  ieps,
  iepVersions,
  meetings,
  type ServicePlan,
  servicePlans,
  type SupportObligation,
  supportObligations,
} from "../schema/iep";

// Re-export the approval-state union for callers.
export type ApprovalStateValue = (typeof approvalStateEnum.enumValues)[number];

export async function listIepsForStudents(
  db: Database,
  studentIds: string[],
): Promise<Array<{ iep: Iep; version: IepVersion }>> {
  if (studentIds.length === 0) return [];
  // Latest version per IEP — order by versionNumber desc, then JS-dedupe
  // by iepId. Cheap at the row count we'll see in v1; revisit when an
  // IEP carries many historical versions.
  const rows = await db
    .select({ iep: ieps, version: iepVersions })
    .from(ieps)
    .innerJoin(iepVersions, eq(iepVersions.iepId, ieps.id))
    .where(inArray(ieps.studentId, studentIds))
    .orderBy(desc(iepVersions.versionNumber));

  const seen = new Set<string>();
  const out: Array<{ iep: Iep; version: IepVersion }> = [];
  for (const r of rows) {
    if (seen.has(r.iep.id)) continue;
    seen.add(r.iep.id);
    out.push(r);
  }
  return out;
}

// OBL-004 — annual ARD 365-day review clock. Returns one row per IEP
// that has an `annualReviewDueAt` set. The caller buckets into
// overdue / due-soon using its own calendar math (admin uses
// `daysBetween` against today; case-manager mirrors). Scope can be
// district-wide (pass `null`) or caseload-limited (pass a list of
// studentIds resolved from the rights graph).
//
// Rows where `annualReviewDueAt IS NULL` are deliberately excluded —
// they surface as a known-gap (the IEP has not been finalized yet, or
// it's a pre-lift historical row) and the cell shows the count of
// rows with a real due-date so the triage strip stays honest.
export interface IepAnnualReviewDueRow {
  iepId: string;
  studentId: string;
  annualReviewDueAt: Date;
}

export async function listIepsWithAnnualReviewDue(
  db: Database,
  scope: { studentIds: readonly string[] | null },
): Promise<IepAnnualReviewDueRow[]> {
  const baseConditions = [isNotNull(ieps.annualReviewDueAt)];
  if (scope.studentIds !== null) {
    if (scope.studentIds.length === 0) return [];
    baseConditions.push(inArray(ieps.studentId, scope.studentIds as string[]));
  }
  const rows = await db
    .select({
      iepId: ieps.id,
      studentId: ieps.studentId,
      annualReviewDueAt: ieps.annualReviewDueAt,
    })
    .from(ieps)
    .where(and(...baseConditions))
    .orderBy(asc(ieps.annualReviewDueAt));
  // Cast away the nullable column — the WHERE clause guarantees notnull.
  return rows.map((r) => ({
    iepId: r.iepId,
    studentId: r.studentId,
    annualReviewDueAt: r.annualReviewDueAt as Date,
  }));
}

export async function createIep(
  db: Database,
  input: NewIep,
): Promise<Iep> {
  const [row] = await db.insert(ieps).values(input).returning();
  return row;
}

export async function getIep(
  db: Database,
  id: string,
): Promise<Iep | undefined> {
  const rows = await db.select().from(ieps).where(eq(ieps.id, id));
  return rows[0];
}

export async function createIepVersion(
  db: Database,
  input: NewIepVersion,
): Promise<IepVersion> {
  const [row] = await db.insert(iepVersions).values(input).returning();
  return row;
}

export async function getIepVersion(
  db: Database,
  id: string,
): Promise<IepVersion | undefined> {
  const rows = await db
    .select()
    .from(iepVersions)
    .where(eq(iepVersions.id, id));
  return rows[0];
}

export async function updateIepVersionSnapshot(
  db: Database,
  id: string,
  snapshot: unknown,
  patch?: Partial<{
    approvalState: ApprovalStateValue;
    effectiveAt: Date | null;
  }>,
): Promise<IepVersion | undefined> {
  const [row] = await db
    .update(iepVersions)
    .set({
      currentSnapshot: snapshot as never,
      ...(patch?.approvalState ? { approvalState: patch.approvalState } : {}),
      ...(patch && "effectiveAt" in patch ? { effectiveAt: patch.effectiveAt } : {}),
      updatedAt: new Date(),
    })
    .where(eq(iepVersions.id, id))
    .returning();
  return row;
}

export async function listMeetingsForIepVersion(
  db: Database,
  iepVersionId: string,
): Promise<Meeting[]> {
  return db
    .select()
    .from(meetings)
    .where(eq(meetings.iepVersionId, iepVersionId))
    .orderBy(asc(meetings.createdAt));
}

// Amendments-without-meeting (OBL-020) appear as `meetings` rows with
// subtype="amendment_without_meeting" — a synthetic meeting that
// carries the amendment's audit + PWN substrate. Returns the amendment
// rows for any IEP whose student is in the scope set, newest first.
// Used by the control-room's derive() to emit `amendment-*`
// queueKinds for every persona who can see the cascade.
export async function listAmendmentsForStudents(
  db: Database,
  studentIds: readonly string[],
): Promise<
  Array<{
    id: string;
    iepVersionId: string;
    studentId: string;
    createdAt: Date;
    finalizedAt: Date | null;
  }>
> {
  if (studentIds.length === 0) return [];
  return db
    .select({
      id: meetings.id,
      iepVersionId: meetings.iepVersionId,
      studentId: ieps.studentId,
      createdAt: meetings.createdAt,
      finalizedAt: meetings.finalizedAt,
    })
    .from(meetings)
    .innerJoin(iepVersions, eq(meetings.iepVersionId, iepVersions.id))
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(meetings.subtype, "amendment_without_meeting"),
        inArray(ieps.studentId, studentIds as string[]),
      ),
    )
    .orderBy(desc(meetings.createdAt));
}

// "Current open" = the most recently created meeting that has not been
// finalized. Used by the transition action to find the meeting row
// whose timestamps should be stamped. The list-meetings query orders
// asc by createdAt, so to find the latest open one we reverse + filter.
export async function getCurrentOpenMeeting(
  db: Database,
  iepVersionId: string,
): Promise<Meeting | undefined> {
  const rows = await db
    .select()
    .from(meetings)
    .where(eq(meetings.iepVersionId, iepVersionId))
    .orderBy(desc(meetings.createdAt));
  return rows.find((m) => m.finalizedAt === null);
}

export async function getMeetingById(
  db: Database,
  id: string,
): Promise<Meeting | undefined> {
  const rows = await db.select().from(meetings).where(eq(meetings.id, id));
  return rows[0];
}

// Meetings where the given personId appears in participants jsonb and
// the meeting isn't finalized yet. Used by the teacher shell to list
// pending ARD invitations. Jsonb `@>` containment scan; cheap on
// dev-size data, gains a GIN index when caseloads scale.
export async function listOpenMeetingsForParticipant(
  db: Database,
  personId: string,
): Promise<Meeting[]> {
  const rows = await db
    .select()
    .from(meetings)
    .where(
      sql`${meetings.finalizedAt} IS NULL AND ${meetings.participants} @> ${JSON.stringify(
        [{ personId }],
      )}::jsonb`,
    )
    .orderBy(desc(meetings.createdAt));
  return rows;
}

// Latest IEP version for a student. Used by the amendment wizard to
// resolve the working version when the caller doesn't pin one.
export async function getLatestEffectiveVersionForStudent(
  db: Database,
  studentId: string,
): Promise<IepVersion | undefined> {
  const rows = await db
    .select({ version: iepVersions })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(eq(ieps.studentId, studentId))
    .orderBy(desc(iepVersions.effectiveAt))
    .limit(1);
  return rows[0]?.version;
}

export async function createMeeting(
  db: Database,
  input: NewMeeting,
): Promise<Meeting> {
  const [row] = await db.insert(meetings).values(input).returning();
  return row;
}

export async function updateMeeting(
  db: Database,
  id: string,
  patch: Partial<NewMeeting>,
): Promise<Meeting | undefined> {
  const [row] = await db
    .update(meetings)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(meetings.id, id))
    .returning();
  return row;
}

// IEP contents — goals, supports, services. All three list helpers
// order by created_at asc so the UI renders insertion order. No
// create/update/delete this round (seed-only); CRUD lifts when a real
// authoring surface ships.
export async function listGoalsForIepVersion(
  db: Database,
  iepVersionId: string,
): Promise<Goal[]> {
  return db
    .select()
    .from(goals)
    .where(eq(goals.iepVersionId, iepVersionId))
    .orderBy(asc(goals.createdAt));
}

export async function getGoal(
  db: Database,
  id: string,
): Promise<Goal | undefined> {
  const rows = await db.select().from(goals).where(eq(goals.id, id));
  return rows[0];
}

// Reuse the schema's NewGoal as the insert shape — the caller hands in
// the iep_version FK, the column fields, and the typed metadata.
export async function createGoal(
  db: Database,
  // biome-ignore lint/suspicious/noExplicitAny: schema's NewGoal includes
  // jsonb fields that drizzle types as `unknown`; the goal-form action
  // narrows the metadata before this is called.
  input: typeof goals.$inferInsert,
): Promise<Goal> {
  const [row] = await db.insert(goals).values(input).returning();
  return row;
}

// Optimistic-concurrency update. The check happens in app code
// (compare Date.getTime()) inside a transaction so SELECT + UPDATE
// are atomic. We can't reliably compare `updated_at = $expected` in
// SQL because Postgres `timestamptz` stores microseconds and JS Date
// rounds to milliseconds — the round-trip loses precision and the
// equality check spuriously fails.
//
// `not_found` = row never existed; `stale` = found but the stored
// updated_at doesn't match the expected one (concurrent writer).
//
// Race window: another writer could squeeze in between our SELECT and
// UPDATE within the same transaction. PostgreSQL's default isolation
// (read-committed) means our SELECT sees their committed UPDATE — if
// they updated, our app-level compare catches it. If they're still
// uncommitted at SELECT time, the row lock from FOR UPDATE would
// serialize us; without FOR UPDATE we accept the small window as
// acceptable for v1 (a real production system would add a sequence
// column for tighter guarantees).
export async function updateGoal(
  db: Database,
  id: string,
  patch: Partial<typeof goals.$inferInsert>,
  expectedUpdatedAt: Date,
): Promise<
  | { ok: true; goal: Goal }
  | { ok: false; reason: "not_found" | "stale" }
> {
  return db.transaction(async (tx) => {
    const existing = await getGoal(tx, id);
    if (!existing) return { ok: false, reason: "not_found" } as const;
    if (existing.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
      return { ok: false, reason: "stale" } as const;
    }
    const [row] = await tx
      .update(goals)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(goals.id, id))
      .returning();
    return { ok: true, goal: row } as const;
  });
}

export async function listSupportsForIepVersion(
  db: Database,
  iepVersionId: string,
): Promise<SupportObligation[]> {
  return db
    .select()
    .from(supportObligations)
    .where(eq(supportObligations.iepVersionId, iepVersionId))
    .orderBy(asc(supportObligations.createdAt));
}

export async function getSupport(
  db: Database,
  id: string,
): Promise<SupportObligation | undefined> {
  const [row] = await db
    .select()
    .from(supportObligations)
    .where(eq(supportObligations.id, id))
    .limit(1);
  return row;
}

export async function createSupport(
  db: Database,
  input: typeof supportObligations.$inferInsert,
): Promise<SupportObligation> {
  const [row] = await db.insert(supportObligations).values(input).returning();
  return row;
}

export async function updateSupport(
  db: Database,
  id: string,
  patch: Partial<typeof supportObligations.$inferInsert>,
): Promise<SupportObligation | undefined> {
  const [row] = await db
    .update(supportObligations)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(supportObligations.id, id))
    .returning();
  return row;
}

export async function deleteSupport(
  db: Database,
  id: string,
): Promise<boolean> {
  const rows = await db
    .delete(supportObligations)
    .where(eq(supportObligations.id, id))
    .returning({ id: supportObligations.id });
  return rows.length > 0;
}

// OBL-024 — flagged goals across a set of IEP versions. The case
// manager uses this to read all open "needs-revision-at-next-ARD"
// signals from teachers/specialists in one place; ordered newest-flag
// first so the latest concern surfaces at the top.
export async function listFlaggedGoalsForVersions(
  db: Database,
  iepVersionIds: string[],
): Promise<Goal[]> {
  if (iepVersionIds.length === 0) return [];
  return db
    .select()
    .from(goals)
    .where(
      and(
        inArray(goals.iepVersionId, iepVersionIds),
        isNotNull(goals.flaggedForRevisionAt),
      ),
    )
    .orderBy(desc(goals.flaggedForRevisionAt));
}

// Lightweight workflow signal — sets the flag on a goal so the case
// manager sees "needs revision at next ARD" without invoking an
// amendment or PWN. Pass `null` reason to clear. Empty-string reason
// normalizes to null on the flagReason column so downstream readers
// have a single truthy check; flaggedForRevisionAt remains the
// authoritative "is this flagged" predicate.
export async function flagGoalForRevision(
  db: Database,
  goalId: string,
  reason: string | null,
): Promise<Goal | undefined> {
  const clearing = reason === null;
  const normalizedReason = clearing
    ? null
    : reason.trim().length === 0
      ? null
      : reason.trim();
  const [row] = await db
    .update(goals)
    .set({
      flaggedForRevisionAt: clearing ? null : new Date(),
      flagReason: normalizedReason,
      updatedAt: new Date(),
    })
    .where(eq(goals.id, goalId))
    .returning();
  return row;
}

export async function listServicePlansForIepVersion(
  db: Database,
  iepVersionId: string,
): Promise<ServicePlan[]> {
  return db
    .select()
    .from(servicePlans)
    .where(eq(servicePlans.iepVersionId, iepVersionId))
    .orderBy(asc(servicePlans.createdAt));
}
