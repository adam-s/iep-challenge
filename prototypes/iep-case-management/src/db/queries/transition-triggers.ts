import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  iepVersions,
  ieps,
  implementationNotices,
  students,
} from "@/db/schema";
import type { ActingPersona } from "@/types/graph";
import { listStudents } from "./lists";
import { ageOnDate } from "@/lib/students/age";
import {
  isAgeAddressed,
  type TransitionConsiderationState,
} from "@/lib/transition/checklist";

export interface TransitionTriggerRow {
  studentId: string;
  studentName: string;
  preferredName: string | null;
  dob: string | null;
  ageNow: number | null;
  activeIepVersionId: string | null;
  texasAddressedCount: number;
  federalAddressedCount: number;
  transferOfRightsNoticeSentAt: Date | null;
}

export interface TransitionTriggerBuckets {
  age14: TransitionTriggerRow[];
  age16: TransitionTriggerRow[];
  age17: TransitionTriggerRow[];
}

const TRANSFER_OF_RIGHTS_REF = "transfer_of_rights_notice";

export async function listTransitionTriggers(
  tenantId: string,
  persona: ActingPersona,
  asOf: Date,
): Promise<TransitionTriggerBuckets> {
  const db = getDb();
  const visible = await listStudents(tenantId, persona);
  if (visible.length === 0) {
    return { age14: [], age16: [], age17: [] };
  }
  const studentIds = visible.map((s) => s.id);

  // dob (skipped from listStudents — pull directly here).
  const studentDobRows = await db
    .select({ id: students.id, dob: students.dob })
    .from(students)
    .where(
      and(
        eq(students.tenantId, tenantId),
        inArray(students.id, studentIds),
      ),
    );
  const dobById = new Map(studentDobRows.map((r) => [r.id, r.dob]));

  // Active (effective) IEP version per student — last effective_at wins.
  // Transition consideration state lives on the parent `ieps.metadata` so we
  // pull both: the version id (for handoff URLs) and the IEP metadata blob.
  const versionRows = await db
    .select({
      id: iepVersions.id,
      iepId: iepVersions.iepId,
      studentId: ieps.studentId,
      effectiveAt: iepVersions.effectiveAt,
      iepMetadata: ieps.metadata,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.approvalState, "effective"),
        inArray(ieps.studentId, studentIds),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt));
  const versionByStudent = new Map<
    string,
    {
      id: string;
      consideration: TransitionConsiderationState | undefined;
    }
  >();
  for (const v of versionRows) {
    if (versionByStudent.has(v.studentId)) continue; // first (newest) wins
    const meta = (v.iepMetadata ?? {}) as Record<string, unknown>;
    versionByStudent.set(v.studentId, {
      id: v.id,
      consideration: (meta.transitionConsideration as
        | TransitionConsiderationState
        | undefined) ?? undefined,
    });
  }

  // Already-sent transfer-of-rights notices, by student.
  const versionIds = [...versionByStudent.values()].map((v) => v.id);
  let sentByVersion = new Map<string, Date>();
  if (versionIds.length > 0) {
    const notices = await db
      .select({
        iepVersionId: implementationNotices.iepVersionId,
        deliveredAt: implementationNotices.deliveredAt,
        createdAt: implementationNotices.createdAt,
      })
      .from(implementationNotices)
      .where(
        and(
          eq(implementationNotices.tenantId, tenantId),
          eq(implementationNotices.responsibilityRef, TRANSFER_OF_RIGHTS_REF),
          inArray(implementationNotices.iepVersionId, versionIds),
        ),
      );
    sentByVersion = new Map(
      notices.map((n) => [n.iepVersionId, n.deliveredAt ?? n.createdAt]),
    );
  }

  const rows: TransitionTriggerRow[] = visible.map((s) => {
    const version = versionByStudent.get(s.id);
    const counts = isAgeAddressed(version?.consideration);
    return {
      studentId: s.id,
      studentName: s.legalName,
      preferredName: s.preferredName,
      dob: dobById.get(s.id) ?? null,
      ageNow: ageOnDate(dobById.get(s.id) ?? null, asOf),
      activeIepVersionId: version?.id ?? null,
      texasAddressedCount: counts.texas,
      federalAddressedCount: counts.federal,
      transferOfRightsNoticeSentAt:
        version != null ? sentByVersion.get(version.id) ?? null : null,
    };
  });

  return {
    // Age 14+ AND nothing recorded yet on the Texas issues. Skip nulls.
    age14: rows.filter(
      (r) => r.ageNow != null && r.ageNow >= 14 && r.texasAddressedCount === 0,
    ),
    // Age 16+ AND nothing recorded yet on the federal domains.
    age16: rows.filter(
      (r) => r.ageNow != null && r.ageNow >= 16 && r.federalAddressedCount === 0,
    ),
    // Age 17+ AND no transfer-of-rights notice on the active IEP yet.
    age17: rows.filter(
      (r) =>
        r.ageNow != null &&
        r.ageNow >= 17 &&
        r.ageNow < 22 &&
        r.transferOfRightsNoticeSentAt == null,
    ),
  };
}
