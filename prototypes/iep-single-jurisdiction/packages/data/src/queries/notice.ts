import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "../client";
import { ieps, iepVersions } from "../schema/iep";
import {
  type ImplementationNotice,
  type NewImplementationNotice,
  implementationNotices,
} from "../schema/notice";

// Substrate for OBL-044 — 34 CFR §300.323(d) per-implementer
// responsibility notification. createNotice() is the insert primitive
// fan-out callers use to emit one implementation_notices row per
// distinct responsible person at IEP finalize; getOpenForRecipient
// powers the per-implementer /today CareGapCard read side.

export async function createNotice(
  db: Database,
  input: NewImplementationNotice,
): Promise<ImplementationNotice> {
  const [row] = await db.insert(implementationNotices).values(input).returning();
  return row;
}

export async function getNotice(
  db: Database,
  id: string,
): Promise<ImplementationNotice | undefined> {
  const rows = await db
    .select()
    .from(implementationNotices)
    .where(eq(implementationNotices.id, id));
  return rows[0];
}

// Notices addressed to one recipient, optionally filtered to
// unacknowledged. Used by family/notices/[id] (drill-down) and a
// future family-home unread-badge.
export async function listNoticesForRecipient(
  db: Database,
  recipientPersonId: string,
  opts: { unacknowledgedOnly?: boolean } = {},
): Promise<ImplementationNotice[]> {
  const conditions = [
    eq(implementationNotices.recipientPersonId, recipientPersonId),
  ];
  if (opts.unacknowledgedOnly) {
    conditions.push(isNull(implementationNotices.acknowledgedAt));
  }
  return db
    .select()
    .from(implementationNotices)
    .where(and(...conditions));
}

// All notices for a given iep version — used by /ieps/[id]/notify to
// overlay per-recipient status onto the resolver output.
export async function listNoticesForVersion(
  db: Database,
  iepVersionId: string,
): Promise<ImplementationNotice[]> {
  return db
    .select()
    .from(implementationNotices)
    .where(eq(implementationNotices.iepVersionId, iepVersionId));
}

// Bulk fetch by (recipient, version) pairs — used by compliance
// rollups (e.g. listMissingNotices).
export async function listNoticesByVersions(
  db: Database,
  iepVersionIds: string[],
): Promise<ImplementationNotice[]> {
  if (iepVersionIds.length === 0) return [];
  return db
    .select()
    .from(implementationNotices)
    .where(inArray(implementationNotices.iepVersionId, iepVersionIds));
}

// Set of studentIds that have at least one implementation_notice row with
// the given responsibilityRef. Used by /admin's deadline triage strip to
// classify which transfer-of-rights-eligible students have already had
// their §300.520 notice fanned out vs. which remain in the overdue cohort.
//
// Join path: implementation_notices → iep_versions → ieps.studentId. We
// don't filter on notice status here — any row (pending / delivered /
// acknowledged) counts as "the notice exists for this student," which is
// the semantic the cohort filter wants (presence ≠ acknowledgement).
export async function studentIdsWithNoticeByRef(
  db: Database,
  ref: string,
): Promise<Set<string>> {
  const rows = await db
    .selectDistinct({ studentId: ieps.studentId })
    .from(implementationNotices)
    .innerJoin(iepVersions, eq(iepVersions.id, implementationNotices.iepVersionId))
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(eq(implementationNotices.responsibilityRef, ref));
  return new Set(rows.map((r) => r.studentId));
}

export async function acknowledgeNotice(
  db: Database,
  id: string,
  at: Date = new Date(),
): Promise<ImplementationNotice | undefined> {
  const [row] = await db
    .update(implementationNotices)
    .set({
      status: "acknowledged",
      acknowledgedAt: at,
      updatedAt: new Date(),
    })
    .where(eq(implementationNotices.id, id))
    .returning();
  return row;
}
