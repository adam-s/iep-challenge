import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { Database } from "../client";
import { auditLogs } from "../schema/audit";
import { classrooms } from "../schema/classroom";
import { manifestationDeterminations } from "../schema/discipline";
import { graphEdges } from "../schema/graph";
import { iepVersions, ieps, meetings } from "../schema/iep";
import { section504Plans } from "../schema/section504";
import { schools } from "../schema/school";
import { students } from "../schema/student";
import { studentTransfers } from "../schema/transfer";
import { users } from "../schema/user";

// District-wide read-only queries powering the admin atlas, search,
// schools registry, school detail, and cross-school ARDs surfaces.
// Every query in this module is admin-only — callers are responsible
// for the persona gate before invoking. No tenant filtering yet since
// the schema isn't tenant-scoped at the row level.

export interface AtlasCounts {
  schools: number;
  classrooms: number;
  students: number;
  ieps: number;
  effectiveIepVersions: number;
  upcomingMeetings: number;
  openTransfers: number;
  activeSurrogates: number;
  pendingManifestations: number;
  section504Plans: number;
}

export async function getAtlasCounts(db: Database): Promise<AtlasCounts> {
  const [
    [schoolsCount],
    [classroomsCount],
    [studentsCount],
    [iepsCount],
    [effectiveCount],
    [upcomingCount],
    [openTransfersCount],
    [activeSurrogatesCount],
    [pendingMdrCount],
    [plans504Count],
  ] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(schools),
    db.select({ n: sql<number>`count(*)::int` }).from(classrooms),
    db.select({ n: sql<number>`count(*)::int` }).from(students),
    db.select({ n: sql<number>`count(*)::int` }).from(ieps),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(iepVersions)
      .where(eq(iepVersions.approvalState, "effective")),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(meetings)
      .where(
        and(
          sql`${meetings.scheduledAt} >= now()`,
          sql`${meetings.finalizedAt} is null`,
        ),
      ),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(studentTransfers)
      .where(sql`${studentTransfers.status} <> 'closed'`),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(graphEdges)
      .where(
        and(
          eq(graphEdges.predicate, "GUARDIAN_OF"),
          eq(graphEdges.derived, false),
          sql`(${graphEdges.metadata}->>'partyType') = 'surrogate_parent'`,
          sql`${graphEdges.endAt} is null`,
        ),
      ),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(manifestationDeterminations)
      .where(eq(manifestationDeterminations.outcome, "pending")),
    db.select({ n: sql<number>`count(*)::int` }).from(section504Plans),
  ]);
  return {
    schools: Number(schoolsCount?.n ?? 0),
    classrooms: Number(classroomsCount?.n ?? 0),
    students: Number(studentsCount?.n ?? 0),
    ieps: Number(iepsCount?.n ?? 0),
    effectiveIepVersions: Number(effectiveCount?.n ?? 0),
    upcomingMeetings: Number(upcomingCount?.n ?? 0),
    openTransfers: Number(openTransfersCount?.n ?? 0),
    activeSurrogates: Number(activeSurrogatesCount?.n ?? 0),
    pendingManifestations: Number(pendingMdrCount?.n ?? 0),
    section504Plans: Number(plans504Count?.n ?? 0),
  };
}

export interface SchoolWithCounts {
  id: string;
  name: string;
  district: string | null;
  classroomCount: number;
  studentCount: number;
}

export async function listSchoolsWithCounts(
  db: Database,
): Promise<SchoolWithCounts[]> {
  // One round trip via correlated subqueries. Schools are small (tens
  // per district) so a join+group-by isn't necessary.
  const rows = await db
    .select({
      id: schools.id,
      name: schools.name,
      district: schools.district,
      classroomCount: sql<number>`(select count(*)::int from ${classrooms} where ${classrooms.schoolId} = ${schools.id})`,
      studentCount: sql<number>`(select count(*)::int from ${students} where ${students.schoolId} = ${schools.id})`,
    })
    .from(schools)
    .orderBy(schools.name);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    district: r.district,
    classroomCount: Number(r.classroomCount ?? 0),
    studentCount: Number(r.studentCount ?? 0),
  }));
}

export interface SchoolDetail {
  school: { id: string; name: string; district: string | null };
  classrooms: Array<{ id: string; name: string }>;
  students: Array<{ id: string; givenName: string; familyName: string }>;
  studentCount: number;
}

export async function getSchoolDetail(
  db: Database,
  schoolId: string,
): Promise<SchoolDetail | undefined> {
  const [school] = await db
    .select({
      id: schools.id,
      name: schools.name,
      district: schools.district,
    })
    .from(schools)
    .where(eq(schools.id, schoolId))
    .limit(1);
  if (!school) return undefined;
  const [rooms, kids] = await Promise.all([
    db
      .select({ id: classrooms.id, name: classrooms.name })
      .from(classrooms)
      .where(eq(classrooms.schoolId, schoolId))
      .orderBy(classrooms.name),
    db
      .select({
        id: students.id,
        givenName: students.givenName,
        familyName: students.familyName,
      })
      .from(students)
      .where(eq(students.schoolId, schoolId))
      .orderBy(students.familyName, students.givenName),
  ]);
  return {
    school,
    classrooms: rooms,
    students: kids,
    studentCount: kids.length,
  };
}

export interface DistrictMeetingRow {
  meetingId: string;
  iepVersionId: string;
  iepId: string;
  studentId: string;
  studentName: string;
  subtype: string;
  scheduledAt: Date | null;
  recordedAt: Date | null;
  finalizedAt: Date | null;
  noticeSentAt: Date | null;
}

export async function listDistrictMeetings(
  db: Database,
  opts: { limit?: number } = {},
): Promise<DistrictMeetingRow[]> {
  const limit = Math.max(1, Math.min(500, opts.limit ?? 100));
  const rows = await db
    .select({
      meetingId: meetings.id,
      iepVersionId: meetings.iepVersionId,
      iepId: iepVersions.iepId,
      studentId: ieps.studentId,
      givenName: students.givenName,
      familyName: students.familyName,
      subtype: meetings.subtype,
      scheduledAt: meetings.scheduledAt,
      recordedAt: meetings.recordedAt,
      finalizedAt: meetings.finalizedAt,
      noticeSentAt: meetings.noticeSentAt,
    })
    .from(meetings)
    .innerJoin(iepVersions, eq(iepVersions.id, meetings.iepVersionId))
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    // Postgres puts NULLs first in `desc` order by default. Meetings
    // without a scheduledAt (just-created drafts) would otherwise sort
    // above genuinely-scheduled ones; force them to the bottom.
    .orderBy(
      sql`${meetings.scheduledAt} desc nulls last`,
      sql`${meetings.recordedAt} desc nulls last`,
      desc(meetings.createdAt),
    )
    .limit(limit);
  return rows.map((r) => ({
    meetingId: r.meetingId,
    iepVersionId: r.iepVersionId,
    iepId: r.iepId,
    studentId: r.studentId,
    studentName: `${r.givenName} ${r.familyName}`.trim(),
    subtype: r.subtype,
    scheduledAt: r.scheduledAt,
    recordedAt: r.recordedAt,
    finalizedAt: r.finalizedAt,
    noticeSentAt: r.noticeSentAt,
  }));
}

export type SearchHitKind = "student" | "user" | "iep";

export interface SearchHit {
  kind: SearchHitKind;
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
}

// District-wide free-text search. ILIKE on indexed text columns; no
// trigram index yet, so the prefix-anchored pattern keeps cost down on
// the seed-sized dataset. Cap is firm (50 per kind) so a one-character
// query can't pull tens of thousands of rows.
export async function searchAll(
  db: Database,
  q: string,
  opts: { limit?: number } = {},
): Promise<SearchHit[]> {
  const trimmed = q.trim();
  // Belt-and-suspenders against a caller that bypasses the page-level
  // q.length >= 2 gate: a one-character query (or pure wildcard) on
  // ILIKE turns into a near-table-scan that pulls 50-row buckets of
  // mostly-irrelevant data.
  if (trimmed.length < 2) return [];
  const limit = Math.max(1, Math.min(50, opts.limit ?? 20));
  // Escape ILIKE wildcards in the user-supplied substring so `%` and
  // `_` don't widen the match. Drizzle parameterizes the value, so
  // injection isn't the risk — but a query of `%` or `_` would otherwise
  // match all rows and burn the cap on noise.
  const escaped = trimmed.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const pattern = `%${escaped}%`;

  const [studentHits, userHits, iepHits] = await Promise.all([
    db
      .select({
        id: students.id,
        givenName: students.givenName,
        familyName: students.familyName,
      })
      .from(students)
      .where(
        or(
          ilike(students.familyName, pattern),
          ilike(students.givenName, pattern),
        ),
      )
      .orderBy(students.familyName, students.givenName)
      .limit(limit),
    db
      .select({
        id: users.id,
        givenName: users.givenName,
        familyName: users.familyName,
        email: users.email,
      })
      .from(users)
      .where(
        or(
          ilike(users.familyName, pattern),
          ilike(users.givenName, pattern),
          ilike(users.email, pattern),
        ),
      )
      .orderBy(users.familyName, users.givenName)
      .limit(limit),
    db
      .select({
        id: ieps.id,
        studentId: ieps.studentId,
        givenName: students.givenName,
        familyName: students.familyName,
      })
      .from(ieps)
      .innerJoin(students, eq(students.id, ieps.studentId))
      .where(
        or(
          ilike(students.familyName, pattern),
          ilike(students.givenName, pattern),
        ),
      )
      .orderBy(students.familyName, students.givenName)
      .limit(limit),
  ]);

  return [
    ...studentHits.map((s): SearchHit => ({
      kind: "student",
      id: s.id,
      title: `${s.givenName} ${s.familyName}`.trim(),
      subtitle: "Student",
      href: `/students/${s.id}`,
    })),
    ...userHits.map((u): SearchHit => ({
      kind: "user",
      id: u.id,
      title: `${u.givenName} ${u.familyName}`.trim() || u.email,
      subtitle: u.email,
      href: `/people/${u.id}`,
    })),
    ...iepHits.map((i): SearchHit => ({
      kind: "iep",
      id: i.id,
      title: `IEP — ${i.givenName} ${i.familyName}`.trim(),
      subtitle: `Student record for ${i.givenName} ${i.familyName}`,
      href: `/ieps/${i.id}`,
    })),
  ];
}

export interface FocusNodeChoice {
  kind: "student" | "user";
  id: string;
  label: string;
}

export async function listFocusNodeChoices(
  db: Database,
  opts: { limit?: number } = {},
): Promise<FocusNodeChoice[]> {
  const limit = Math.max(1, Math.min(200, opts.limit ?? 50));
  const [studentRows, userRows] = await Promise.all([
    db
      .select({
        id: students.id,
        givenName: students.givenName,
        familyName: students.familyName,
      })
      .from(students)
      .orderBy(students.familyName, students.givenName)
      .limit(limit),
    db
      .select({
        id: users.id,
        givenName: users.givenName,
        familyName: users.familyName,
      })
      .from(users)
      .orderBy(users.familyName, users.givenName)
      .limit(limit),
  ]);
  return [
    ...studentRows.map(
      (s): FocusNodeChoice => ({
        kind: "student",
        id: s.id,
        label: `${s.givenName} ${s.familyName}`.trim(),
      }),
    ),
    ...userRows.map(
      (u): FocusNodeChoice => ({
        kind: "user",
        id: u.id,
        label: `${u.givenName} ${u.familyName}`.trim(),
      }),
    ),
  ];
}

export interface RightsGraphEdgeRow {
  edgeId: string;
  predicate: string;
  subjectKind: string;
  subjectId: string;
  subjectLabel: string;
  objectKind: string;
  objectId: string;
  objectLabel: string;
  startAt: Date | null;
  endAt: Date | null;
  derived: boolean;
  metadata: Record<string, unknown> | null;
}

// Edges where the focus node is either subject or object. We label
// subject/object names by joining to students/users where applicable
// (best-effort — unknown node kinds fall back to the bare ID).
export async function listEdgesForFocus(
  db: Database,
  focus: { kind: "student" | "user"; id: string },
): Promise<RightsGraphEdgeRow[]> {
  const focusFilter = (
    focus.kind === "student"
      ? or(
          and(
            eq(graphEdges.subjectKind, "student"),
            eq(graphEdges.subjectId, focus.id),
          ),
          and(
            eq(graphEdges.objectKind, "student"),
            eq(graphEdges.objectId, focus.id),
          ),
        )
      : or(
          and(
            eq(graphEdges.subjectKind, "person"),
            eq(graphEdges.subjectId, focus.id),
          ),
          and(
            eq(graphEdges.objectKind, "person"),
            eq(graphEdges.objectId, focus.id),
          ),
        )
  );

  const edges = await db
    .select()
    .from(graphEdges)
    .where(focusFilter)
    .orderBy(graphEdges.predicate, desc(graphEdges.startAt));

  const personIds = new Set<string>();
  const studentIds = new Set<string>();
  for (const e of edges) {
    if (e.subjectKind === "person") personIds.add(e.subjectId);
    if (e.objectKind === "person") personIds.add(e.objectId);
    if (e.subjectKind === "student") studentIds.add(e.subjectId);
    if (e.objectKind === "student") studentIds.add(e.objectId);
  }
  const [userRows, studentRows] = await Promise.all([
    personIds.size > 0
      ? db
          .select({
            id: users.id,
            givenName: users.givenName,
            familyName: users.familyName,
          })
          .from(users)
          .where(inArray(users.id, Array.from(personIds)))
      : Promise.resolve([] as Array<{
          id: string;
          givenName: string;
          familyName: string;
        }>),
    studentIds.size > 0
      ? db
          .select({
            id: students.id,
            givenName: students.givenName,
            familyName: students.familyName,
          })
          .from(students)
          .where(inArray(students.id, Array.from(studentIds)))
      : Promise.resolve([] as Array<{
          id: string;
          givenName: string;
          familyName: string;
        }>),
  ]);
  const userById = new Map(
    userRows.map((u) => [
      u.id,
      `${u.givenName} ${u.familyName}`.trim() || u.id,
    ]),
  );
  const studentById = new Map(
    studentRows.map((s) => [
      s.id,
      `${s.givenName} ${s.familyName}`.trim() || s.id,
    ]),
  );

  function label(kind: string, id: string): string {
    if (kind === "person") return userById.get(id) ?? id;
    if (kind === "student") return studentById.get(id) ?? id;
    return `${kind}:${id.slice(0, 8)}`;
  }

  return edges.map((e) => ({
    edgeId: e.id,
    predicate: e.predicate,
    subjectKind: e.subjectKind,
    subjectId: e.subjectId,
    subjectLabel: label(e.subjectKind, e.subjectId),
    objectKind: e.objectKind,
    objectId: e.objectId,
    objectLabel: label(e.objectKind, e.objectId),
    startAt: e.startAt,
    endAt: e.endAt,
    derived: e.derived,
    metadata: (e.metadata ?? null) as Record<string, unknown> | null,
  }));
}

export interface RecentAuditRow {
  id: string;
  action: string;
  resourceKind: string;
  resourceId: string;
  actorPersonId: string | null;
  occurredAt: Date;
}

export async function listRecentAudit(
  db: Database,
  opts: { limit?: number } = {},
): Promise<RecentAuditRow[]> {
  const limit = Math.max(1, Math.min(200, opts.limit ?? 25));
  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      resourceKind: auditLogs.resourceKind,
      resourceId: auditLogs.resourceId,
      actorPersonId: auditLogs.actorPersonId,
      occurredAt: auditLogs.occurredAt,
    })
    .from(auditLogs)
    .orderBy(desc(auditLogs.occurredAt))
    .limit(limit);
  return rows;
}
