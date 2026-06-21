import { and, eq, gte, inArray, sql } from "drizzle-orm";
import type { Database } from "../client";
import { auditLogs, type AuditLog } from "../schema/audit";
import { graphEdges } from "../schema/graph";

// Disclosure-log queries — back the admin-side FERPA §99.32 surface.
// Two shapes: an audit-row stream resolvable to a student over a time
// window, and a school-officials roster derived from the rights graph.
// Recordable-vs-exempt classification lives in @iep/domain/disclosure
// (pure function over (action, metadata)) so the page + tests share
// one vocabulary.
//
// Lifted from prototypes/iep-case-management/src/db/queries/
// disclosure-log.ts. Monorepo translations:
//   - tenants dropped (no multi-tenancy in v1)
//   - persons → users (the admin shell already uses users.id throughout)
//   - section_enrollments not in the monorepo schema yet; ENROLLED_IN
//     edges in graph_edges stand in for the same idea.

export interface StudentAuditRow {
  id: string;
  occurredAt: Date;
  action: string;
  actorPersonId: string | null;
  resourceKind: string;
  resourceId: string;
  metadata: Record<string, unknown>;
}

// Cap consistent with packages/data/src/queries/audit.ts. Bounds the
// per-call cost on a hot student and signals when the result was
// truncated so the page can render a "showing N most recent" warning
// instead of silently dropping rows.
export const STUDENT_AUDIT_HARD_LIMIT = 200;

// Pulls every audit row resolvable to this student in a time window.
// "Resolvable" means either:
//   - resourceKind = 'student' AND resourceId = studentId, OR
//   - metadata->>'studentId' = studentId.
// We use a SQL-side OR with a jsonb path filter so the table scan
// stays in the DB. Cap at STUDENT_AUDIT_HARD_LIMIT — a year-long
// `since` window on a heavily-touched student would otherwise pull
// thousands of rows into memory and produce a misleading recordable
// count if the page filtered in-app without knowing the result was
// already truncated.
export async function listAuditRowsForStudent(
  db: Database,
  studentId: string,
  since: Date,
  limit: number = STUDENT_AUDIT_HARD_LIMIT,
): Promise<StudentAuditRow[]> {
  const capped = Math.min(Math.max(1, limit), STUDENT_AUDIT_HARD_LIMIT);
  const rows = await db
    .select({
      id: auditLogs.id,
      occurredAt: auditLogs.occurredAt,
      action: auditLogs.action,
      actorPersonId: auditLogs.actorPersonId,
      resourceKind: auditLogs.resourceKind,
      resourceId: auditLogs.resourceId,
      metadata: auditLogs.metadata,
    })
    .from(auditLogs)
    .where(
      and(
        gte(auditLogs.occurredAt, since),
        sql`(
          (${auditLogs.resourceKind} = 'student' AND ${auditLogs.resourceId} = ${studentId}::uuid)
          OR ${auditLogs.metadata}->>'studentId' = ${studentId}
        )`,
      ),
    )
    .orderBy(sql`${auditLogs.occurredAt} desc`)
    .limit(capped);
  return rows.map((r) => ({
    ...r,
    metadata: (r.metadata ?? {}) as Record<string, unknown>,
  }));
}

export type SchoolOfficialRole =
  | "case_manager"
  | "gen_ed_teacher"
  | "related_service_provider"
  | "administrator"
  | "other";

export interface SchoolOfficialAccessRow {
  personId: string;
  role: SchoolOfficialRole;
  lastAccessAt: Date | null;
  accessCount: number;
}

// Roster of school officials with §99.32(d) legitimate educational
// interest in this student. Sourced from the rights-graph:
//   - CASE_MANAGES (person → student): case_manager
//   - PROVIDES_SERVICE_TO (person → student): related_service_provider
//   - MUST_BE_INFORMED_OF (person → student): other
//   - TEACHES (person → section) ∩ ENROLLED_IN (student → section): gen_ed_teacher
// Last-access + count are computed against the audit window so the page
// can render "Mr. Garza last opened the record on Apr 2 (4 actions)."
//
// `precomputedAuditRows` lets a caller that already fetched the audit
// window pass it through, avoiding a duplicate `audit_logs` scan when
// the page renders both surfaces from the same time window.
export async function listSchoolOfficialAccessForStudent(
  db: Database,
  studentId: string,
  since: Date,
  precomputedAuditRows?: StudentAuditRow[],
): Promise<SchoolOfficialAccessRow[]> {
  // Direct edges to the student.
  const directEdges = await db
    .select({
      personId: graphEdges.subjectId,
      predicate: graphEdges.predicate,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.objectId, studentId),
        eq(graphEdges.objectKind, "student"),
        inArray(graphEdges.predicate, [
          "CASE_MANAGES",
          "PROVIDES_SERVICE_TO",
          "MUST_BE_INFORMED_OF",
        ]),
        sql`(${graphEdges.endAt} IS NULL OR ${graphEdges.endAt} > now())`,
      ),
    );

  // Teachers via section enrollment.
  const enrollments = await db
    .select({ sectionId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.subjectKind, "student"),
        eq(graphEdges.subjectId, studentId),
        eq(graphEdges.predicate, "ENROLLED_IN"),
        eq(graphEdges.objectKind, "section"),
        sql`(${graphEdges.endAt} IS NULL OR ${graphEdges.endAt} > now())`,
      ),
    );
  const sectionIds = enrollments.map((r) => r.sectionId);
  const teacherEdges = sectionIds.length
    ? await db
        .select({
          personId: graphEdges.subjectId,
          predicate: graphEdges.predicate,
        })
        .from(graphEdges)
        .where(
          and(
            eq(graphEdges.predicate, "TEACHES"),
            inArray(graphEdges.objectId, sectionIds),
            sql`(${graphEdges.endAt} IS NULL OR ${graphEdges.endAt} > now())`,
          ),
        )
    : [];

  const roleByPerson = new Map<string, SchoolOfficialRole>();
  for (const e of directEdges) {
    if (e.predicate === "CASE_MANAGES") {
      roleByPerson.set(e.personId, "case_manager");
    } else if (e.predicate === "PROVIDES_SERVICE_TO") {
      // Don't overwrite a CASE_MANAGES already claimed for this person.
      if (!roleByPerson.has(e.personId)) {
        roleByPerson.set(e.personId, "related_service_provider");
      }
    } else if (e.predicate === "MUST_BE_INFORMED_OF") {
      if (!roleByPerson.has(e.personId)) {
        roleByPerson.set(e.personId, "other");
      }
    }
  }
  for (const e of teacherEdges) {
    if (!roleByPerson.has(e.personId)) {
      roleByPerson.set(e.personId, "gen_ed_teacher");
    }
  }

  if (roleByPerson.size === 0) return [];

  // Last-access + count: scan the audit window once and bucket by actor.
  // Reuse a precomputed result if the caller already paid the scan cost.
  const auditRows =
    precomputedAuditRows ??
    (await listAuditRowsForStudent(db, studentId, since));
  const auditByActor = new Map<string, { lastAt: Date; count: number }>();
  for (const r of auditRows) {
    if (!r.actorPersonId) continue;
    if (!roleByPerson.has(r.actorPersonId)) continue;
    const entry = auditByActor.get(r.actorPersonId);
    if (!entry) {
      auditByActor.set(r.actorPersonId, {
        lastAt: r.occurredAt,
        count: 1,
      });
    } else {
      entry.count += 1;
      if (r.occurredAt > entry.lastAt) entry.lastAt = r.occurredAt;
    }
  }

  return [...roleByPerson.entries()]
    .map(([personId, role]): SchoolOfficialAccessRow => {
      const audit = auditByActor.get(personId);
      return {
        personId,
        role,
        lastAccessAt: audit?.lastAt ?? null,
        accessCount: audit?.count ?? 0,
      };
    })
    .sort((a, b) => {
      // Recent actors first; then by personId for a stable tail.
      const aTime = a.lastAccessAt?.getTime() ?? 0;
      const bTime = b.lastAccessAt?.getTime() ?? 0;
      if (aTime !== bTime) return bTime - aTime;
      return a.personId.localeCompare(b.personId);
    });
}

export type AuditLogRow = AuditLog;
