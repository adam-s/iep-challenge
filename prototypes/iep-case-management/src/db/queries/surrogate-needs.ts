import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { graphEdges, students } from "@/db/schema";

/**
 * §300.519 — students who need a surrogate parent appointed.
 *
 * A student "needs a surrogate" when there's no active `IS_LEGAL_PARTY_FOR`
 * edge whose `metadata.partyType` is set to a canonical value (biological /
 * adoptive / foster / guardian / person-acting-in-place-of-parent /
 * surrogate / self-adult-student). Pending placeholder edges without a
 * partyType deliberately count as "no fully-vetted party" so the bucket
 * surfaces them. Same applies to expired edges (`endAt` in the past).
 */

const CANONICAL_PARTY_TYPES: ReadonlySet<string> = new Set([
  "biological_parent",
  "adoptive_parent",
  "foster_parent",
  "guardian",
  "person_acting_in_place_of_parent",
  "surrogate_parent",
  "self_adult_student",
]);

export interface SurrogateNeedRow {
  studentId: string;
  studentName: string;
  preferredName: string | null;
  gradeLevel: string | null;
  /** Days since the most recent legal-party edge ended, or null if none on file. */
  daysWithoutActiveParty: number | null;
}

export async function listStudentsNeedingSurrogate(
  tenantId: string,
  asOf: Date = new Date(),
): Promise<SurrogateNeedRow[]> {
  const db = getDb();
  const [studentRows, edgeRows] = await Promise.all([
    db
      .select({
        id: students.id,
        legalName: students.legalName,
        preferredName: students.preferredName,
        gradeLevel: students.gradeLevel,
      })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "active"))),
    db
      .select({
        subjectId: graphEdges.subjectId,
        objectId: graphEdges.objectId,
        startAt: graphEdges.startAt,
        endAt: graphEdges.endAt,
        metadata: graphEdges.metadata,
        derived: graphEdges.derived,
      })
      .from(graphEdges)
      .where(
        and(
          eq(graphEdges.tenantId, tenantId),
          eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
          eq(graphEdges.objectKind, "student"),
          eq(graphEdges.derived, false),
        ),
      ),
  ]);

  const edgesByStudent = new Map<
    string,
    Array<(typeof edgeRows)[number]>
  >();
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
      return active && typeof pt === "string" && CANONICAL_PARTY_TYPES.has(pt);
    });
    if (hasCanonical) continue;

    // Compute "days without active party" — useful for the bucket detail.
    let mostRecentEnd: Date | null = null;
    for (const e of edges) {
      if (!e.endAt) continue;
      if (e.endAt > asOf) continue;
      if (!mostRecentEnd || e.endAt > mostRecentEnd) mostRecentEnd = e.endAt;
    }
    const daysWithoutActiveParty =
      mostRecentEnd != null
        ? Math.max(0, Math.floor((asOf.getTime() - mostRecentEnd.getTime()) / 86_400_000))
        : null;

    out.push({
      studentId: s.id,
      studentName: s.legalName,
      preferredName: s.preferredName,
      gradeLevel: s.gradeLevel,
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
