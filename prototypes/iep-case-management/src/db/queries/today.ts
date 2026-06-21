/**
 * /today daily-brief query. Persona-scoped lesson/student/support hydration.
 *
 * Walks the persona-scoped edge graph FIRST, then hydrates relational rows. Every
 * student that surfaces has been verified visible to the acting persona
 * via deriveVisibility(). The matcher runs on (lesson demands × student
 * IEP supports) using the pure function from lib/match/lesson-supports.
 */

import { and, between, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { getTenantStoredEdges } from "@/db/queries/edges";
import {
  evidenceItems,
  goals,
  lessonDemands,
  lessons,
  meetings,
  sections,
  servicePlans,
  serviceSessions,
  students,
  supportObligations,
} from "@/db/schema";
import {
  groupBySupport,
  matchSupportsForLesson,
  type ApplicableSupport,
  type MatcherSupport,
} from "@/lib/match/lesson-supports";
import type { LessonDemandKind } from "@/lib/match/types";
import {
  deriveVisibility,
  type VisibilityScope,
} from "@/lib/rights/derive";
import type { ActingPersona, GraphEdge } from "@/types/graph";

export interface GoalSummary {
  goalId: string;
  domain: string;
  statement: string;
}

export interface SupportDeliveryEntry {
  supportId: string;
  state: string;
  capturedAt: string;
}

export interface ServiceForToday {
  serviceId: string;
  serviceType: string;
  minutesPlanned: number | null;
  alreadyLoggedToday: number; // delivered minutes so far today
}

export interface StudentInLesson {
  studentId: string;
  studentName: string;
  iepVersionId: string | null;
  goals: GoalSummary[];
  matches: ApplicableSupport[];
  groupedMatches: ReturnType<typeof groupBySupport>;
  recentDeliveries: SupportDeliveryEntry[];
  /** Service plans tied to this student that the acting persona provides. */
  servicesForToday: ServiceForToday[];
}

export interface LessonCard {
  lessonId: string;
  sectionId: string;
  sectionTitle: string;
  sectionCourseCode: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number | null;
  demands: LessonDemandKind[];
  students: StudentInLesson[];
}

export interface PendingArdInvitation {
  meetingId: string;
  studentName: string;
  subtype: string;
  scheduledAt: string | null;
}

export interface TodayBrief {
  persona: ActingPersona;
  asOf: string;
  /** Date window the brief covers — start/end of the local day. */
  windowStart: string;
  windowEnd: string;
  lessons: LessonCard[];
  /**
   * ARD invitations awaiting RSVP for this persona (OBL-010 implementer-side).
   * Empty for personas that don't get invited (family, evaluator-only, etc.).
   */
  pendingArdInvitations: PendingArdInvitation[];
  /** When the persona has no lessons-driven view (e.g., guardian / auditor). */
  emptyReason?: string;
}

/**
 * List meetings where the acting persona is on the participant roster but
 * hasn't yet confirmed, signed, or been excused. Implementer-side
 * counterpart to the prep page's invitee list (OBL-010 / OBL-049).
 */
export async function listPendingArdInvitations(args: {
  tenantId: string;
  personId: string;
}): Promise<PendingArdInvitation[]> {
  const db = getDb();
  // Drizzle doesn't model jsonb containment cleanly here; fetch then filter
  // in-memory. The total meeting count per tenant is small enough that this
  // is fine.
  const rows = await db
    .select({
      meetingId: meetings.id,
      subtype: meetings.subtype,
      scheduledAt: meetings.scheduledAt,
      participants: meetings.participants,
      studentLegalName: students.legalName,
      studentPreferredName: students.preferredName,
    })
    .from(meetings)
    .innerJoin(students, eq(students.id, meetings.studentId))
    .where(eq(meetings.tenantId, args.tenantId));
  const out: PendingArdInvitation[] = [];
  for (const r of rows) {
    const me = (r.participants ?? []).find((p) => p.personId === args.personId);
    if (!me) continue;
    if (me.confirmedAt || me.excusedAt || me.signatureAt) continue;
    out.push({
      meetingId: r.meetingId,
      studentName: r.studentPreferredName ?? r.studentLegalName,
      subtype: r.subtype,
      scheduledAt: r.scheduledAt?.toISOString() ?? null,
    });
  }
  return out;
}

export async function getTodayBrief(args: {
  tenantId: string;
  persona: ActingPersona;
  /** Defaults to "now". Lets us preview tomorrow / replay yesterday. */
  asOf?: Date;
}): Promise<TodayBrief> {
  const persona = args.persona;
  const asOf = args.asOf ?? new Date();
  const start = startOfDay(asOf);
  const end = endOfDay(asOf);

  // Guardians do not get a daily brief — caller redirects them.
  if (persona.kind === "family") {
    return {
      persona,
      asOf: asOf.toISOString(),
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
      lessons: [],
      pendingArdInvitations: [],
      emptyReason: "Guardians do not have a daily brief — open a student page instead.",
    };
  }

  // ARD invitations the persona owes a response on (OBL-010 / OBL-049).
  const pendingArdInvitations = await listPendingArdInvitations({
    tenantId: args.tenantId,
    personId: persona.personId,
  });

  const db = getDb();

  // Load tenant edges once; visibility derivation runs in-memory.
  const edges = await getTenantStoredEdges(args.tenantId);
  const scope = deriveVisibility(persona, edges);

  // Determine which sections to pull lessons from.
  const sectionIds = await resolveSectionScope(persona, edges, scope, args.tenantId);
  if (sectionIds.length === 0) {
    return {
      persona,
      asOf: asOf.toISOString(),
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
      lessons: [],
      pendingArdInvitations,
      emptyReason: "No sections in scope for today.",
    };
  }

  // Lessons within the scope + window.
  const lessonRows = await db
    .select({
      id: lessons.id,
      sectionId: lessons.sectionId,
      title: lessons.title,
      scheduledAt: lessons.scheduledAt,
      durationMinutes: lessons.durationMinutes,
      sectionTitle: sections.title,
      sectionCourseCode: sections.courseCode,
    })
    .from(lessons)
    .innerJoin(sections, eq(sections.id, lessons.sectionId))
    .where(
      and(
        eq(lessons.tenantId, args.tenantId),
        inArray(lessons.sectionId, sectionIds),
        between(lessons.scheduledAt, start, end),
      ),
    )
    .orderBy(lessons.scheduledAt);

  if (lessonRows.length === 0) {
    return {
      persona,
      asOf: asOf.toISOString(),
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
      lessons: [],
      pendingArdInvitations,
      emptyReason: "No lessons scheduled in your scope today.",
    };
  }

  // Demand tags, indexed by lessonId.
  const demandRows = await db
    .select()
    .from(lessonDemands)
    .where(
      and(
        eq(lessonDemands.tenantId, args.tenantId),
        inArray(
          lessonDemands.lessonId,
          lessonRows.map((l) => l.id),
        ),
      ),
    );
  const demandsByLesson = groupBy(demandRows, (r) => r.lessonId, (r) => r.demandKind);

  // Enrolled student ids per section (filtered by visibility scope).
  const enrollmentEdges = edges.filter(
    (e) =>
      e.predicate === "ENROLLED_IN" &&
      e.subjectKind === "student" &&
      sectionIds.includes(e.objectId) &&
      (persona.kind === "administrator" ||
        scope.studentIds.has(e.subjectId)),
  );
  const studentIdsBySection = new Map<string, string[]>();
  for (const e of enrollmentEdges) {
    studentIdsBySection.set(e.objectId, [
      ...(studentIdsBySection.get(e.objectId) ?? []),
      e.subjectId,
    ]);
  }

  const allStudentIds = Array.from(
    new Set(enrollmentEdges.map((e) => e.subjectId)),
  );
  if (allStudentIds.length === 0) {
    return {
      persona,
      asOf: asOf.toISOString(),
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
      lessons: lessonRows.map((l) => emptyLessonCard(l, demandsByLesson.get(l.id) ?? [])),
      pendingArdInvitations,
      emptyReason: "Lessons scheduled, but no students in scope.",
    };
  }

  // Hydrate students.
  const studentRows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .where(
      and(
        eq(students.tenantId, args.tenantId),
        inArray(students.id, allStudentIds),
      ),
    );
  const studentById = new Map(studentRows.map((s) => [s.id, s]));

  // Active IEP version per student.
  const activeIepEdges = edges.filter(
    (e) =>
      e.predicate === "HAS_ACTIVE_IEP" &&
      e.subjectKind === "student" &&
      allStudentIds.includes(e.subjectId),
  );
  const iepVersionByStudent = new Map(
    activeIepEdges.map((e) => [e.subjectId, e.objectId]),
  );
  const versionIds = Array.from(new Set(iepVersionByStudent.values()));

  // Goals + supports per IEP version.
  const goalRows = versionIds.length
    ? await db
        .select()
        .from(goals)
        .where(inArray(goals.iepVersionId, versionIds))
    : [];
  const goalsByVersion = groupBy(goalRows, (g) => g.iepVersionId, (g) => g);

  const supportRows = versionIds.length
    ? await db
        .select()
        .from(supportObligations)
        .where(inArray(supportObligations.iepVersionId, versionIds))
    : [];
  const supportsByVersion = groupBy(supportRows, (s) => s.iepVersionId, (s) => s);

  // Service plans for specialist persona — what services they provide today.
  const serviceRows = versionIds.length
    ? await db
        .select()
        .from(servicePlans)
        .where(inArray(servicePlans.iepVersionId, versionIds))
    : [];
  // Sessions delivered today (so the UI can show "30 / 60 min" already logged).
  const sessionsToday = serviceRows.length
    ? await db
        .select()
        .from(serviceSessions)
        .where(
          and(
            inArray(
              serviceSessions.serviceId,
              serviceRows.map((s) => s.id),
            ),
            between(serviceSessions.deliveredAt, start, end),
          ),
        )
    : [];
  const minutesByService = new Map<string, number>();
  for (const s of sessionsToday) {
    if (s.status === "delivered") {
      minutesByService.set(
        s.serviceId,
        (minutesByService.get(s.serviceId) ?? 0) + (s.minutesDelivered ?? 0),
      );
    }
  }

  // Recent support deliveries (today only, for the relevant lessons).
  const lessonIds = lessonRows.map((l) => l.id);
  const recentDeliveries = lessonIds.length
    ? await db
        .select()
        .from(evidenceItems)
        .where(
          and(
            eq(evidenceItems.tenantId, args.tenantId),
            inArray(evidenceItems.studentId, allStudentIds),
            between(evidenceItems.capturedAt, start, end),
          ),
        )
    : [];

  // Build cards.
  const cards: LessonCard[] = lessonRows.map((l) => {
    const demands = (demandsByLesson.get(l.id) ?? []) as LessonDemandKind[];
    const enrolled = studentIdsBySection.get(l.sectionId) ?? [];
    const studentsInLesson: StudentInLesson[] = enrolled
      .map((sid): StudentInLesson | null => {
        const stu = studentById.get(sid);
        if (!stu) return null;
        const versionId = iepVersionByStudent.get(sid) ?? null;
        const studentSupports: MatcherSupport[] = versionId
          ? (supportsByVersion.get(versionId) ?? []).map((s) => ({
              id: s.id,
              description: s.description,
              supportType: s.supportType,
            }))
          : [];
        const matches = matchSupportsForLesson({
          demands,
          student: { id: sid, supports: studentSupports },
        });
        const grouped = groupBySupport(matches);
        const studentGoals: GoalSummary[] = versionId
          ? (goalsByVersion.get(versionId) ?? []).map((g) => ({
              goalId: g.id,
              domain: g.domain,
              statement: g.statement,
            }))
          : [];
        const studentServices = serviceRows
          .filter((s) => s.iepVersionId === versionId)
          .filter((s) => {
            // Only show services this persona is provider for, OR they case-manage / admin.
            if (
              persona.kind === "administrator" ||
              persona.kind === "case_manager"
            )
              return true;
            if (persona.kind === "related_service_provider" && s.providerId === persona.personId)
              return true;
            return false;
          })
          .map(
            (s): ServiceForToday => ({
              serviceId: s.id,
              serviceType: s.serviceType,
              minutesPlanned: s.minutes,
              alreadyLoggedToday: minutesByService.get(s.id) ?? 0,
            }),
          );
        const recentForStudent = recentDeliveries
          .filter((e) => e.studentId === sid)
          .map(
            (e): SupportDeliveryEntry => ({
              supportId: e.supportId ?? "",
              state: (e.metadata?.state as string | undefined) ?? "delivered",
              capturedAt: e.capturedAt.toISOString(),
            }),
          )
          .filter((d) => d.supportId);
        return {
          studentId: sid,
          studentName: stu.preferredName ?? stu.legalName,
          iepVersionId: versionId,
          goals: studentGoals,
          matches,
          groupedMatches: grouped,
          recentDeliveries: recentForStudent,
          servicesForToday: studentServices,
        };
      })
      .filter((s): s is StudentInLesson => s !== null);
    return {
      lessonId: l.id,
      sectionId: l.sectionId,
      sectionTitle: l.sectionTitle,
      sectionCourseCode: l.sectionCourseCode,
      title: l.title,
      scheduledAt: l.scheduledAt.toISOString(),
      durationMinutes: l.durationMinutes,
      demands,
      students: studentsInLesson,
    };
  });

  return {
    persona,
    asOf: asOf.toISOString(),
    windowStart: start.toISOString(),
    windowEnd: end.toISOString(),
    lessons: cards,
    pendingArdInvitations,
  };
}

// ---------- helpers ----------

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}
function endOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(23, 59, 59, 999);
  return out;
}
function groupBy<T, K, V>(
  items: T[],
  keyFn: (t: T) => K,
  valueFn: (t: T) => V,
): Map<K, V[]> {
  const out = new Map<K, V[]>();
  for (const item of items) {
    const k = keyFn(item);
    out.set(k, [...(out.get(k) ?? []), valueFn(item)]);
  }
  return out;
}
function emptyLessonCard(
  l: {
    id: string;
    sectionId: string;
    title: string;
    scheduledAt: Date;
    durationMinutes: number | null;
    sectionTitle: string;
    sectionCourseCode: string;
  },
  demands: LessonDemandKind[],
): LessonCard {
  return {
    lessonId: l.id,
    sectionId: l.sectionId,
    sectionTitle: l.sectionTitle,
    sectionCourseCode: l.sectionCourseCode,
    title: l.title,
    scheduledAt: l.scheduledAt.toISOString(),
    durationMinutes: l.durationMinutes,
    demands,
    students: [],
  };
}

/**
 * Sections in scope for today. For teachers: TEACHES edges. For case
 * managers: any section their caseload students are enrolled in. For
 * specialists: same logic via PROVIDES_SERVICE_TO. For admin/auditor:
 * all sections in tenant.
 */
async function resolveSectionScope(
  persona: ActingPersona,
  edges: GraphEdge[],
  scope: VisibilityScope,
  tenantId: string,
): Promise<string[]> {
  if (persona.kind === "administrator") {
    const rows = await getDb()
      .select({ id: sections.id })
      .from(sections)
      .where(eq(sections.tenantId, tenantId));
    return rows.map((r) => r.id);
  }
  if (persona.kind === "gen_ed_teacher") {
    return Array.from(scope.sectionIds);
  }
  // Case manager / specialist: sections any visible student is enrolled in.
  const studentIds = Array.from(scope.studentIds);
  if (studentIds.length === 0) return [];
  const sectionSet = new Set<string>();
  for (const e of edges) {
    if (
      e.predicate === "ENROLLED_IN" &&
      e.subjectKind === "student" &&
      studentIds.includes(e.subjectId) &&
      e.objectKind === "section"
    ) {
      sectionSet.add(e.objectId);
    }
  }
  return Array.from(sectionSet);
}
