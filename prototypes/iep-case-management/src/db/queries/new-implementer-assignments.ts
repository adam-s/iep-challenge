import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ieps, iepVersions, implementationNotices, students } from "@/db/schema";

/**
 * OBL-044 — implementer-facing inbox of "you've been newly assigned supports
 * or services on student X's IEP, effective [date]." Surfaces the rows
 * fanned out at finalize time that haven't been acknowledged yet.
 *
 * Filters:
 * - recipient = the calling persona
 * - role_assignment_slice IS NOT NULL  (legacy generic notices are excluded)
 * - effective_at IS NOT NULL           (CM hasn't declared implementation yet → not actionable)
 * - acknowledged_at IS NULL            (still in the inbox)
 *
 * Ordered newest-effective first.
 */
export async function listNewImplementerAssignments(
  tenantId: string,
  personId: string,
) {
  const db = getDb();
  const rows = await db
    .select({
      noticeId: implementationNotices.id,
      iepVersionId: implementationNotices.iepVersionId,
      effectiveAt: implementationNotices.effectiveAt,
      roleAssignmentSlice: implementationNotices.roleAssignmentSlice,
      studentId: ieps.studentId,
      studentName: students.legalName,
    })
    .from(implementationNotices)
    .innerJoin(iepVersions, eq(iepVersions.id, implementationNotices.iepVersionId))
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        eq(implementationNotices.recipientPersonId, personId),
        isNotNull(implementationNotices.roleAssignmentSlice),
        isNotNull(implementationNotices.effectiveAt),
        isNull(implementationNotices.acknowledgedAt),
      ),
    )
    .orderBy(desc(implementationNotices.effectiveAt));
  return rows;
}
