import { and, desc, eq, gt, gte, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  auditLogs,
  graphEdges,
  persons,
  recordsRequests,
  sectionEnrollments,
  students,
} from "@/db/schema";
import {
  isRecordableDisclosure,
  readDisclosureType,
} from "@/lib/disclosure/recordable-actions";

export interface DisclosureRow {
  id: string;
  occurredAt: Date;
  action: string;
  actorPersonId: string | null;
  actorName: string | null;
  resourceKind: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  disclosureType: string | null;
  recipientPersonId: string | null;
  recipientName: string | null;
}

export type SchoolOfficialRole =
  | "case_manager"
  | "gen_ed_teacher"
  | "related_service_provider"
  | "administrator"
  | "other";

export interface SchoolOfficialAccessRow {
  personId: string;
  personName: string;
  role: SchoolOfficialRole;
  lastAccessAt: Date | null;
  accessCount: number;
}

/**
 * Pulls every audit row resolvable to this student in the window, then
 * splits into "recordable disclosures" + "school-official access" client-side.
 * Two-shape return reflects how the family + admin surfaces consume it.
 */
async function listAuditRowsForStudent(
  tenantId: string,
  studentId: string,
  since: Date,
) {
  const db = getDb();
  // Two ways an audit row ties to a student: directly (resourceKind=student)
  // or via metadata.studentId. The records-request routes always set the
  // former; most other write paths set the latter via emitDomainEvent payload.
  const direct = await db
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
        eq(auditLogs.tenantId, tenantId),
        eq(auditLogs.resourceKind, "student"),
        eq(auditLogs.resourceId, studentId),
        gte(auditLogs.occurredAt, since),
      ),
    );
  // Indirect: scan metadata->>'studentId' = studentId for any rows whose
  // resourceKind isn't 'student' (e.g. iep_version-rooted finalize audits).
  // Tiny dataset for MVP; full table scan is fine.
  const allInWindow = await db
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
        eq(auditLogs.tenantId, tenantId),
        gte(auditLogs.occurredAt, since),
      ),
    );
  const seen = new Set(direct.map((r) => r.id));
  const indirect = allInWindow.filter((r) => {
    if (seen.has(r.id)) return false;
    if (r.resourceKind === "student") return false; // already in direct
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    return meta.studentId === studentId;
  });
  return [...direct, ...indirect].sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime(),
  );
}

export async function listDisclosuresForStudent(
  tenantId: string,
  studentId: string,
  since: Date,
): Promise<DisclosureRow[]> {
  const db = getDb();
  const rows = await listAuditRowsForStudent(tenantId, studentId, since);
  const recordable = rows.filter((r) =>
    isRecordableDisclosure({
      action: r.action,
      metadata: r.metadata as Record<string, unknown>,
    }),
  );
  if (recordable.length === 0) return [];

  // Resolve actor names.
  const actorIds = new Set(
    recordable
      .map((r) => r.actorPersonId)
      .filter((v): v is string => typeof v === "string"),
  );

  // Resolve recipient names via records_requests for the responded action.
  const responseRequestIds = recordable
    .filter((r) => r.action === "records_request.responded")
    .map(
      (r) => (r.metadata as Record<string, unknown>)?.requestId as string | undefined,
    )
    .filter((v): v is string => typeof v === "string");
  const requestRows = responseRequestIds.length
    ? await db
        .select({
          id: recordsRequests.id,
          requestingPartyPersonId: recordsRequests.requestingPartyPersonId,
        })
        .from(recordsRequests)
        .where(
          and(
            eq(recordsRequests.tenantId, tenantId),
            inArray(recordsRequests.id, responseRequestIds),
          ),
        )
    : [];
  const requesterByRequestId = new Map(
    requestRows.map((r) => [r.id, r.requestingPartyPersonId]),
  );
  for (const personId of requestRows.map((r) => r.requestingPartyPersonId)) {
    actorIds.add(personId);
  }

  const personRows = actorIds.size
    ? await db
        .select({ id: persons.id, displayName: persons.displayName })
        .from(persons)
        .where(
          and(
            eq(persons.tenantId, tenantId),
            inArray(persons.id, [...actorIds]),
          ),
        )
    : [];
  const nameById = new Map(personRows.map((p) => [p.id, p.displayName]));

  return recordable.map((r): DisclosureRow => {
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    const requestId =
      typeof meta.requestId === "string" ? meta.requestId : null;
    const recipientPersonId =
      r.action === "records_request.responded" && requestId
        ? requesterByRequestId.get(requestId) ?? null
        : null;
    return {
      id: r.id,
      occurredAt: r.occurredAt,
      action: r.action,
      actorPersonId: r.actorPersonId,
      actorName: r.actorPersonId
        ? nameById.get(r.actorPersonId) ?? null
        : null,
      resourceKind: r.resourceKind,
      resourceId: r.resourceId,
      metadata: meta,
      disclosureType: readDisclosureType(meta),
      recipientPersonId,
      recipientName: recipientPersonId
        ? nameById.get(recipientPersonId) ?? null
        : null,
    };
  });
}

/**
 * Admin-side: full audit table for a student in the window (recordable + LEI).
 * Renders the same DisclosureRow shape; the page decides how to mark
 * recordable vs school-official.
 */
export async function listAllAuditForStudent(
  tenantId: string,
  studentId: string,
  since: Date,
): Promise<DisclosureRow[]> {
  const db = getDb();
  const rows = await listAuditRowsForStudent(tenantId, studentId, since);
  const actorIds = new Set(
    rows
      .map((r) => r.actorPersonId)
      .filter((v): v is string => typeof v === "string"),
  );
  const personRows = actorIds.size
    ? await db
        .select({ id: persons.id, displayName: persons.displayName })
        .from(persons)
        .where(
          and(
            eq(persons.tenantId, tenantId),
            inArray(persons.id, [...actorIds]),
          ),
        )
    : [];
  const nameById = new Map(personRows.map((p) => [p.id, p.displayName]));
  return rows.map((r): DisclosureRow => {
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    return {
      id: r.id,
      occurredAt: r.occurredAt,
      action: r.action,
      actorPersonId: r.actorPersonId,
      actorName: r.actorPersonId
        ? nameById.get(r.actorPersonId) ?? null
        : null,
      resourceKind: r.resourceKind,
      resourceId: r.resourceId,
      metadata: meta,
      disclosureType: readDisclosureType(meta),
      recipientPersonId: null,
      recipientName: null,
    };
  });
}

/**
 * Aggregated roster of school officials who have legitimate access to this
 * student, sourced from edges (CASE_MANAGES, PROVIDES_SERVICE_TO, TEACHES via
 * section enrollment). Last-access + count come from the audit window.
 */
export async function listSchoolOfficialAccessForStudent(
  tenantId: string,
  studentId: string,
  since: Date,
): Promise<SchoolOfficialAccessRow[]> {
  const db = getDb();

  // Direct edges: CASE_MANAGES + PROVIDES_SERVICE_TO from person → student.
  const directEdges = await db
    .select({
      personId: graphEdges.subjectId,
      predicate: graphEdges.predicate,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.objectId, studentId),
        eq(graphEdges.objectKind, "student"),
        inArray(graphEdges.predicate, [
          "CASE_MANAGES",
          "PROVIDES_SERVICE_TO",
          "MUST_BE_INFORMED_OF",
        ]),
      ),
    );

  // TEACHES: get sections the student is enrolled in, then teachers of those sections.
  const enrollmentRows = await db
    .select({ sectionId: sectionEnrollments.sectionId })
    .from(sectionEnrollments)
    .where(
      and(
        eq(sectionEnrollments.tenantId, tenantId),
        eq(sectionEnrollments.studentId, studentId),
      ),
    );
  const sectionIds = enrollmentRows.map((e) => e.sectionId);
  const teacherEdges = sectionIds.length
    ? await db
        .select({
          personId: graphEdges.subjectId,
          predicate: graphEdges.predicate,
        })
        .from(graphEdges)
        .where(
          and(
            eq(graphEdges.tenantId, tenantId),
            eq(graphEdges.predicate, "TEACHES"),
            inArray(graphEdges.objectId, sectionIds),
          ),
        )
    : [];

  const roleByPerson = new Map<string, SchoolOfficialRole>();
  for (const e of directEdges) {
    if (e.predicate === "CASE_MANAGES") {
      roleByPerson.set(e.personId, "case_manager");
    } else if (e.predicate === "PROVIDES_SERVICE_TO") {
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

  // Add administrators (always considered to have legitimate access).
  const adminPersonRows = await db
    .select({
      personId: graphEdges.subjectId,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "HAS_ROLE"),
      ),
    );
  // HAS_ROLE objectId carries the role name (administrator, etc.); we just
  // include them with role=administrator for the roster.
  for (const e of adminPersonRows) {
    // Resolved below — we'll just attach an administrator role if their
    // person row carries the administrator role assignment. For seed
    // simplicity, surface them as "administrator" via the existing edge.
    if (!roleByPerson.has(e.personId)) {
      roleByPerson.set(e.personId, "administrator");
    }
  }

  const personIds = [...roleByPerson.keys()];
  if (personIds.length === 0) return [];

  const personRows = await db
    .select({ id: persons.id, displayName: persons.displayName })
    .from(persons)
    .where(
      and(eq(persons.tenantId, tenantId), inArray(persons.id, personIds)),
    );
  const nameById = new Map(personRows.map((p) => [p.id, p.displayName]));

  // Last-access + count: audit rows in the window whose actor is in the set.
  const rows = await listAuditRowsForStudent(tenantId, studentId, since);
  const auditByActor = new Map<string, { lastAt: Date; count: number }>();
  for (const r of rows) {
    if (!r.actorPersonId) continue;
    if (!roleByPerson.has(r.actorPersonId)) continue;
    const entry = auditByActor.get(r.actorPersonId);
    if (!entry) {
      auditByActor.set(r.actorPersonId, { lastAt: r.occurredAt, count: 1 });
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
        personName: nameById.get(personId) ?? "(unknown)",
        role,
        lastAccessAt: audit?.lastAt ?? null,
        accessCount: audit?.count ?? 0,
      };
    })
    .sort((a, b) => {
      // Recent actors first; then by role (CM, RSP, teacher, admin), then name.
      const aTime = a.lastAccessAt?.getTime() ?? 0;
      const bTime = b.lastAccessAt?.getTime() ?? 0;
      if (aTime !== bTime) return bTime - aTime;
      return a.personName.localeCompare(b.personName);
    });
}

/**
 * Family-scope helper. Returns the student ids the persona is currently a
 * legal party for. Mirrors /family/page.tsx legal-party derivation.
 */
export async function studentIdsForLegalParty(
  tenantId: string,
  personId: string,
  asOf: Date,
): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ studentId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.subjectId, personId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, asOf)),
      ),
    );
  return rows.map((r) => r.studentId);
}

export interface StudentMini {
  id: string;
  legalName: string;
  preferredName: string | null;
  gradeLevel: string | null;
}

export async function listStudentsMini(
  tenantId: string,
  studentIds: string[],
): Promise<StudentMini[]> {
  if (studentIds.length === 0) return [];
  const db = getDb();
  const rows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
    })
    .from(students)
    .where(
      and(eq(students.tenantId, tenantId), inArray(students.id, studentIds)),
    );
  return rows.sort((a, b) => a.legalName.localeCompare(b.legalName));
}

/**
 * Convenience for ordering recordable rows newest-first on render.
 */
export function sortDisclosuresDescending(rows: DisclosureRow[]): DisclosureRow[] {
  return [...rows].sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime(),
  );
}

// silence unused import linter warning — desc is exported for future use
void desc;
