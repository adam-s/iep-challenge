import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { iepVersions, ieps, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { AutismSupplementEditor } from "./AutismSupplementEditor";
import type { AutismSupplement } from "@/lib/supplements/autism";

/**
 * OBL-025 — Texas autism supplement editor. Surfaces an 11-strategy
 * consideration checklist with per-strategy included/rationale state.
 * Pulls the existing supplement from `iepVersions.metadata.autismSupplement`
 * if present so re-editing doesn't lose prior decisions.
 */
export default async function AutismSupplementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [row] = await db
    .select({
      id: iepVersions.id,
      metadata: iepVersions.metadata,
      studentId: ieps.studentId,
      studentLegalName: students.legalName,
      studentPreferredName: students.preferredName,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)))
    .limit(1);
  if (!row) notFound();

  const existing = (row.metadata as { autismSupplement?: AutismSupplement })
    .autismSupplement;
  const studentName = row.studentPreferredName ?? row.studentLegalName;

  return (
    <AutismSupplementEditor
      iepVersionId={id}
      studentId={row.studentId}
      studentName={studentName}
      existing={existing ?? null}
    />
  );
}
