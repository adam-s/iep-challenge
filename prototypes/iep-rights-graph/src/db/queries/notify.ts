/**
 * Recipient resolver for an IEP version. Used by /ieps/[id]/notify.
 *
 * Recipients are derived from MUST_BE_INFORMED_OF edges (collapsed to people)
 * plus any RESPONSIBLE_FOR edges whose obligation is CONTAINED_IN this IEP
 * version. For each recipient, we return the chain of stored edges that
 * justify their inclusion so the UI can render a JustificationTrail.
 */

import { and, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  graphEdges,
  implementationNotices,
  persons,
  consentRecords,
  iepVersions,
  ieps,
} from "@/db/schema";
import type { GraphEdge } from "@/types/graph";

export interface RecipientRow {
  personId: string;
  personName: string;
  email: string | null;
  reasons: string[];
  justification: GraphEdge[];
  notice: {
    id: string | null;
    status: "none" | "pending" | "delivered" | "acknowledged" | "failed";
    deliveredAt: string | null;
    acknowledgedAt: string | null;
  };
}

export interface NotifyResolution {
  iepVersionId: string;
  studentId: string;
  studentName: string;
  recipients: RecipientRow[];
  consents: Array<{
    id: string;
    consentType: string;
    status: string;
    effectiveAt: string | null;
  }>;
}

export async function resolveRecipients(
  tenantId: string,
  iepVersionId: string,
): Promise<NotifyResolution> {
  const db = getDb();

  // Look up version + student.
  const [versionRow] = await db
    .select({
      id: iepVersions.id,
      iepId: iepVersions.iepId,
      studentId: ieps.studentId,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.id, iepVersionId),
      ),
    )
    .limit(1);
  if (!versionRow) {
    throw new Error(`iep_version ${iepVersionId} not found`);
  }

  // CONTAINS edges from this version → obligation IDs (support / service / goal).
  const containsRows = await db
    .select()
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "CONTAINS"),
        eq(graphEdges.subjectId, iepVersionId),
        eq(graphEdges.derived, false),
      ),
    );

  const obligationIds = containsRows.map((r) => r.objectId);

  // Direct MUST_BE_INFORMED_OF for this iep_version.
  const informedRows = await db
    .select()
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "MUST_BE_INFORMED_OF"),
        eq(graphEdges.objectId, iepVersionId),
        eq(graphEdges.derived, false),
      ),
    );

  // RESPONSIBLE_FOR edges where the obligation is contained in this version.
  const responsibleRows =
    obligationIds.length > 0
      ? await db
          .select()
          .from(graphEdges)
          .where(
            and(
              eq(graphEdges.tenantId, tenantId),
              eq(graphEdges.predicate, "RESPONSIBLE_FOR"),
              inArray(graphEdges.objectId, obligationIds),
              eq(graphEdges.derived, false),
            ),
          )
      : [];

  // Group by recipient personId; collect justification edges + reasons.
  const byPerson = new Map<string, { reasons: Set<string>; edges: GraphEdge[] }>();

  for (const r of informedRows) {
    const e = toEdge(r);
    const entry = byPerson.get(r.subjectId) ?? {
      reasons: new Set<string>(),
      edges: [],
    };
    entry.reasons.add("MUST_BE_INFORMED_OF this IEP version");
    entry.edges.push(e);
    byPerson.set(r.subjectId, entry);
  }

  for (const r of responsibleRows) {
    const containsEdge = containsRows.find((c) => c.objectId === r.objectId);
    const e = toEdge(r);
    const entry = byPerson.get(r.subjectId) ?? {
      reasons: new Set<string>(),
      edges: [],
    };
    entry.reasons.add(
      `RESPONSIBLE_FOR ${r.objectKind} contained in this version`,
    );
    entry.edges.push(e);
    if (containsEdge) entry.edges.push(toEdge(containsEdge));
    byPerson.set(r.subjectId, entry);
  }

  const recipientIds = [...byPerson.keys()];
  if (recipientIds.length === 0) {
    return {
      iepVersionId,
      studentId: versionRow.studentId,
      studentName: await studentName(tenantId, versionRow.studentId),
      recipients: [],
      consents: await activeConsents(tenantId, versionRow.studentId),
    };
  }

  const personRows = await db
    .select()
    .from(persons)
    .where(
      and(eq(persons.tenantId, tenantId), inArray(persons.id, recipientIds)),
    );
  const personById = new Map(personRows.map((p) => [p.id, p]));

  const noticeRows = await db
    .select()
    .from(implementationNotices)
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        eq(implementationNotices.iepVersionId, iepVersionId),
        inArray(implementationNotices.recipientPersonId, recipientIds),
      ),
    );

  // Pick the most recent notice per recipient.
  const noticeByPerson = new Map<string, (typeof noticeRows)[number]>();
  for (const n of noticeRows) {
    const existing = noticeByPerson.get(n.recipientPersonId);
    if (
      !existing ||
      (n.createdAt && existing.createdAt && n.createdAt > existing.createdAt)
    ) {
      noticeByPerson.set(n.recipientPersonId, n);
    }
  }

  const recipients: RecipientRow[] = recipientIds.map((personId) => {
    const entry = byPerson.get(personId)!;
    const person = personById.get(personId);
    const notice = noticeByPerson.get(personId);
    return {
      personId,
      personName: person?.displayName ?? "(unknown)",
      email: person?.email ?? null,
      reasons: [...entry.reasons],
      justification: entry.edges,
      notice: {
        id: notice?.id ?? null,
        status: notice
          ? (notice.acknowledgedAt
              ? "acknowledged"
              : (notice.status as RecipientRow["notice"]["status"]))
          : "none",
        deliveredAt: notice?.deliveredAt?.toISOString() ?? null,
        acknowledgedAt: notice?.acknowledgedAt?.toISOString() ?? null,
      },
    };
  });

  // Stable sort: not-yet-acknowledged first.
  recipients.sort((a, b) => {
    const score = (s: RecipientRow["notice"]["status"]) =>
      s === "acknowledged" ? 2 : s === "delivered" ? 1 : 0;
    return score(a.notice.status) - score(b.notice.status);
  });

  return {
    iepVersionId,
    studentId: versionRow.studentId,
    studentName: await studentName(tenantId, versionRow.studentId),
    recipients,
    consents: await activeConsents(tenantId, versionRow.studentId),
  };
}

async function studentName(
  tenantId: string,
  studentId: string,
): Promise<string> {
  const db = getDb();
  const { students } = await import("@/db/schema");
  const [r] = await db
    .select({ name: students.legalName })
    .from(students)
    .where(and(eq(students.tenantId, tenantId), eq(students.id, studentId)))
    .limit(1);
  return r?.name ?? "(unknown student)";
}

async function activeConsents(tenantId: string, studentId: string) {
  const db = getDb();
  const rows = await db
    .select({
      id: consentRecords.id,
      consentType: consentRecords.consentType,
      status: consentRecords.status,
      effectiveAt: consentRecords.effectiveAt,
    })
    .from(consentRecords)
    .where(
      and(
        eq(consentRecords.tenantId, tenantId),
        eq(consentRecords.studentId, studentId),
        or(
          eq(consentRecords.status, "received"),
          eq(consentRecords.status, "requested"),
        ),
      ),
    );
  return rows.map((r) => ({
    id: r.id,
    consentType: r.consentType,
    status: r.status,
    effectiveAt: r.effectiveAt?.toISOString() ?? null,
  }));
}

function toEdge(r: typeof graphEdges.$inferSelect): GraphEdge {
  return {
    id: r.id,
    predicate: r.predicate as GraphEdge["predicate"],
    subjectKind: r.subjectKind as GraphEdge["subjectKind"],
    subjectId: r.subjectId,
    objectKind: r.objectKind as GraphEdge["objectKind"],
    objectId: r.objectId,
    derived: r.derived,
    sourceBasis: r.sourceBasis,
    sourceRef: r.sourceRef ?? undefined,
    startAt: r.startAt?.toISOString() ?? null,
    endAt: r.endAt?.toISOString() ?? null,
  };
}
