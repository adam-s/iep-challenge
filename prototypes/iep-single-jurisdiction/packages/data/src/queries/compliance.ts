import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "../client";
import { graphEdges } from "../schema/graph";
import { ieps, iepVersions } from "../schema/iep";
import { implementationNotices } from "../schema/notice";
import { students } from "../schema/student";

// Lifted from prototypes/iep-rights-graph/src/db/queries/compliance.ts.
// Read-only rollups derived from stored relational + graph state.
//
// Three rollups in the prototype:
//   1. Overdue annual reviews — handled via
//      `iepQueries.listIepsWithAnnualReviewDue` (the column has lifted;
//      callers bucket rows by `annualReviewDueAt` directly rather than
//      summing through this module).
//   2. Missing notices — IMPLEMENTED here. People who MUST_BE_INFORMED_OF
//      a finalized IEP version but whose implementation_notice has not
//      been acknowledged (or doesn't exist).
//   3. Zero-session services — DEFERRED (depends on service_sessions
//      which hasn't lifted).

export interface MissingNoticeRow {
  iepVersionId: string;
  studentId: string;
  studentName: string;
  recipientId: string;
  responsibilityRef: string | null;
}

export async function listMissingNotices(
  db: Database,
): Promise<MissingNoticeRow[]> {
  // Stored MUST_BE_INFORMED_OF edges across every version. The recipient
  // is the subject, the iep_version is the object.
  const informEdges = await db
    .select()
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "MUST_BE_INFORMED_OF"),
        eq(graphEdges.derived, false),
      ),
    );

  const recipientIds = Array.from(new Set(informEdges.map((e) => e.subjectId)));
  const versionIds = Array.from(new Set(informEdges.map((e) => e.objectId)));
  if (recipientIds.length === 0 || versionIds.length === 0) return [];

  // Notices for these (recipient, version) pairs.
  const notices = await db
    .select()
    .from(implementationNotices)
    .where(
      and(
        inArray(implementationNotices.recipientPersonId, recipientIds),
        inArray(implementationNotices.iepVersionId, versionIds),
      ),
    );

  const ackKey = (recipientId: string, versionId: string): string =>
    `${recipientId}|${versionId}`;
  const acked = new Set(
    notices
      .filter((n) => n.acknowledgedAt !== null)
      .map((n) => ackKey(n.recipientPersonId, n.iepVersionId)),
  );

  // Hydrate version → student → student name.
  const versionRows = await db
    .select({
      id: iepVersions.id,
      studentId: ieps.studentId,
      givenName: students.givenName,
      familyName: students.familyName,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(inArray(iepVersions.id, versionIds));
  const versionMeta = new Map<string, {
    studentId: string;
    studentName: string;
  }>(
    versionRows.map((v) => [
      v.id,
      {
        studentId: v.studentId,
        studentName: `${v.givenName} ${v.familyName}`.trim(),
      },
    ]),
  );

  const out: MissingNoticeRow[] = [];
  for (const edge of informEdges) {
    if (acked.has(ackKey(edge.subjectId, edge.objectId))) continue;
    const meta = versionMeta.get(edge.objectId);
    if (!meta) continue;
    out.push({
      iepVersionId: edge.objectId,
      studentId: meta.studentId,
      studentName: meta.studentName,
      recipientId: edge.subjectId,
      responsibilityRef: edge.sourceRef ?? null,
    });
  }
  return out;
}

export interface ComplianceSummary {
  missingNoticeCount: number;
  totalActiveIeps: number;
  // OverdueIepCount + zeroSessionServiceCount lift when their underlying
  // schemas land.
}

export async function summarizeCompliance(
  db: Database,
): Promise<ComplianceSummary> {
  const [activeVersions, missing] = await Promise.all([
    db
      .select({ id: iepVersions.id })
      .from(iepVersions)
      .where(isNull(iepVersions.supersededAt)),
    listMissingNotices(db),
  ]);
  return {
    missingNoticeCount: missing.length,
    totalActiveIeps: activeVersions.length,
  };
}
