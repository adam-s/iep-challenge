import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import {
  isCanonicalPartyType,
  type LegalPartyType,
  type SurrogateTrigger,
} from "@iep/domain/surrogate";
import type { Database } from "../client";
import { graphEdges } from "../schema/graph";
import { roleAssignments } from "../schema/role";
import { students } from "../schema/student";
import { type NewUser, type User, users } from "../schema/user";

// Surrogate-parent queries — appoint, list, and surface students who
// need an appointment. Storage reuses the rights graph:
//
//   • `users` row for the appointee
//   • `role_assignments` row granting role=guardian (so they resolve as
//     a parent-shell persona)
//   • `graph_edges` row with predicate=GUARDIAN_OF and
//     metadata.partyType="surrogate_parent" (so canSeeStudent grants
//     the appointee family-persona reads on the student)
//
// The metadata.partyType discriminator is the load-bearing piece: it
// distinguishes biological/adoptive/foster guardians from a §300.519
// surrogate without forking the rights-graph predicate enum.

export interface AppointSurrogateInput {
  studentId: string;
  appointeeUser: NewUser;
  trigger: SurrogateTrigger;
  effectiveDate: string; // YYYY-MM-DD
  notes?: string;
  appointedByPersonId: string;
}

export interface AppointmentResult {
  user: User;
  edgeId: string;
  appointedAt: Date;
}

// Per-student advisory lock for surrogate appointment. Auto-released
// at tx commit/abort. Serializes concurrent appointSurrogate calls for
// the same student so the "already-appointed?" check + the triple-write
// are atomic.
export async function acquireStudentSurrogateLock(
  db: Database,
  studentId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('surrogate-appoint:' || ${studentId}))`,
  );
}

// Is there already an active surrogate-parent appointment for this
// student? Looks for a GUARDIAN_OF edge with metadata.partyType =
// "surrogate_parent" and endAt null (or in the future).
export async function hasActiveSurrogate(
  db: Database,
  studentId: string,
  asOf: Date = new Date(),
): Promise<boolean> {
  const rows = await db
    .select({
      endAt: graphEdges.endAt,
      metadata: graphEdges.metadata,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "GUARDIAN_OF"),
        eq(graphEdges.objectKind, "student"),
        eq(graphEdges.objectId, studentId),
        eq(graphEdges.derived, false),
      ),
    );
  return rows.some((r) => {
    const active = !r.endAt || r.endAt > asOf;
    if (!active) return false;
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    return meta.partyType === "surrogate_parent";
  });
}

export async function appointSurrogate(
  db: Database,
  input: AppointSurrogateInput,
): Promise<AppointmentResult> {
  const appointedAt = new Date();
  // Insert the user (defaults are fine — the appointee is a person
  // with an email and a name, and that's all `users` requires).
  const [user] = await db
    .insert(users)
    .values(input.appointeeUser)
    .returning();
  // Grant the guardian role so the persona resolver treats the
  // appointee as a family persona.
  await db.insert(roleAssignments).values({
    personId: user.id,
    role: "guardian",
    scopeKind: "student",
    scopeId: input.studentId,
    startAt: appointedAt,
  });
  const [edge] = await db
    .insert(graphEdges)
    .values({
      predicate: "GUARDIAN_OF",
      subjectKind: "person",
      subjectId: user.id,
      objectKind: "student",
      objectId: input.studentId,
      startAt: appointedAt,
      metadata: {
        partyType: "surrogate_parent" satisfies LegalPartyType,
        trigger: input.trigger,
        appointedAt: appointedAt.toISOString(),
        effectiveDate: input.effectiveDate,
        appointedByPersonId: input.appointedByPersonId,
        ...(input.notes ? { notes: input.notes } : {}),
      },
    })
    .returning({ id: graphEdges.id });
  return { user, edgeId: edge.id, appointedAt };
}

export interface SurrogateAppointmentRow {
  edgeId: string;
  studentId: string;
  studentName: string;
  appointeeName: string;
  appointeeEmail: string;
  trigger: SurrogateTrigger | null;
  appointedAt: Date | null;
  effectiveDate: string | null;
  endedAt: Date | null;
}

export async function listSurrogateAppointments(
  db: Database,
): Promise<SurrogateAppointmentRow[]> {
  // All GUARDIAN_OF edges where metadata.partyType === 'surrogate_parent'.
  // Pull both active and ended so the registry can show history.
  const rows = await db
    .select({
      edgeId: graphEdges.id,
      studentId: graphEdges.objectId,
      appointeeId: graphEdges.subjectId,
      startAt: graphEdges.startAt,
      endAt: graphEdges.endAt,
      metadata: graphEdges.metadata,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "GUARDIAN_OF"),
        eq(graphEdges.objectKind, "student"),
        eq(graphEdges.derived, false),
      ),
    );
  const surrogateRows = rows.filter((r) => {
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    return meta.partyType === "surrogate_parent";
  });
  if (surrogateRows.length === 0) return [];

  const appointeeIds = Array.from(new Set(surrogateRows.map((r) => r.appointeeId)));
  const studentIds = Array.from(new Set(surrogateRows.map((r) => r.studentId)));
  const [appointeeRows, studentRows] = await Promise.all([
    db.select().from(users).where(inArray(users.id, appointeeIds)),
    db
      .select({
        id: students.id,
        givenName: students.givenName,
        familyName: students.familyName,
      })
      .from(students)
      .where(inArray(students.id, studentIds)),
  ]);
  const appointeeById = new Map(appointeeRows.map((u) => [u.id, u]));
  const studentById = new Map(studentRows.map((s) => [s.id, s]));

  return surrogateRows
    .map((r): SurrogateAppointmentRow | null => {
      const u = appointeeById.get(r.appointeeId);
      const s = studentById.get(r.studentId);
      if (!u || !s) return null;
      const meta = (r.metadata ?? {}) as Record<string, unknown>;
      const trigger =
        typeof meta.trigger === "string"
          ? (meta.trigger as SurrogateTrigger)
          : null;
      return {
        edgeId: r.edgeId,
        studentId: r.studentId,
        studentName: `${s.givenName} ${s.familyName}`.trim(),
        appointeeName: `${u.givenName} ${u.familyName}`.trim(),
        appointeeEmail: u.email,
        trigger,
        appointedAt: r.startAt ?? null,
        effectiveDate:
          typeof meta.effectiveDate === "string"
            ? (meta.effectiveDate as string)
            : null,
        endedAt: r.endAt ?? null,
      };
    })
    .filter((r): r is SurrogateAppointmentRow => r != null)
    .sort((a, b) => {
      const aT = a.appointedAt?.getTime() ?? 0;
      const bT = b.appointedAt?.getTime() ?? 0;
      return bT - aT;
    });
}

export interface SurrogateNeedRow {
  studentId: string;
  studentName: string;
  daysWithoutActiveParty: number | null;
}

// §300.519 — students with no fully-vetted legal party on file.
// "Fully vetted" = an active GUARDIAN_OF edge whose metadata.partyType
// is one of the canonical types. A bare GUARDIAN_OF edge with no
// partyType counts as "not vetted" so it surfaces.
export async function listStudentsNeedingSurrogate(
  db: Database,
  scopedStudentIds: string[],
  asOf: Date = new Date(),
): Promise<SurrogateNeedRow[]> {
  if (scopedStudentIds.length === 0) return [];
  const studentRows = await db
    .select({
      id: students.id,
      givenName: students.givenName,
      familyName: students.familyName,
    })
    .from(students)
    .where(inArray(students.id, scopedStudentIds));

  const edgeRows = await db
    .select({
      objectId: graphEdges.objectId,
      startAt: graphEdges.startAt,
      endAt: graphEdges.endAt,
      metadata: graphEdges.metadata,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "GUARDIAN_OF"),
        eq(graphEdges.objectKind, "student"),
        eq(graphEdges.derived, false),
      ),
    );

  const edgesByStudent = new Map<string, Array<(typeof edgeRows)[number]>>();
  for (const e of edgeRows) {
    const list = edgesByStudent.get(e.objectId) ?? [];
    list.push(e);
    edgesByStudent.set(e.objectId, list);
  }

  const out: SurrogateNeedRow[] = [];
  for (const s of studentRows) {
    const edges = edgesByStudent.get(s.id) ?? [];
    const hasCanonical = edges.some((e) => {
      const active = !e.endAt || e.endAt > asOf;
      const pt = (e.metadata as Record<string, unknown> | null)?.partyType;
      return active && isCanonicalPartyType(pt);
    });
    if (hasCanonical) continue;

    let mostRecentEnd: Date | null = null;
    for (const e of edges) {
      if (!e.endAt) continue;
      if (e.endAt > asOf) continue;
      if (!mostRecentEnd || e.endAt > mostRecentEnd) mostRecentEnd = e.endAt;
    }
    const daysWithoutActiveParty =
      mostRecentEnd != null
        ? Math.max(
            0,
            Math.floor((asOf.getTime() - mostRecentEnd.getTime()) / 86_400_000),
          )
        : null;

    out.push({
      studentId: s.id,
      studentName: `${s.givenName} ${s.familyName}`.trim(),
      daysWithoutActiveParty,
    });
  }
  return out.sort((a, b) => {
    const ad = a.daysWithoutActiveParty ?? Number.MAX_SAFE_INTEGER;
    const bd = b.daysWithoutActiveParty ?? Number.MAX_SAFE_INTEGER;
    if (ad !== bd) return bd - ad;
    return a.studentName.localeCompare(b.studentName);
  });
}
