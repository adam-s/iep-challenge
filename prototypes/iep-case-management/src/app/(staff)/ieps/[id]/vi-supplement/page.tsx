import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { iepVersions, ieps, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { ViSupplementEditor } from "./ViSupplementEditor";
import type { ViSupplement } from "@/lib/supplements/vi";

export default async function ViSupplementPage({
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

  const existing = (row.metadata as { viSupplement?: ViSupplement })
    .viSupplement;
  const studentName = row.studentPreferredName ?? row.studentLegalName;

  return (
    <ViSupplementEditor
      iepVersionId={id}
      studentId={row.studentId}
      studentName={studentName}
      existing={existing ?? null}
    />
  );
}
