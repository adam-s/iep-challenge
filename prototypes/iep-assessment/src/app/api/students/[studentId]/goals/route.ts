import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { goals, ieps, iepVersions } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();

  // Pull goals on the student's most-recent non-superseded IEP version, scoped
  // to the active tenant. The double tenant filter (ieps + goals) is belt-and-
  // suspenders against a goal whose iep_version belongs to a different tenant
  // — a state the schema doesn't permit but the FK alone doesn't enforce
  // cross-tenant.
  const rows = await db
    .select({
      id: goals.id,
      tenantId: goals.tenantId,
      domain: goals.domain,
      statement: goals.statement,
      baseline: goals.baseline,
      target: goals.target,
      measurementType: goals.measurementType,
      criterionValue: goals.criterionValue,
      criterionUnit: goals.criterionUnit,
      reportingCadence: goals.reportingCadence,
    })
    .from(goals)
    .innerJoin(iepVersions, eq(goals.iepVersionId, iepVersions.id))
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(ieps.studentId, studentId),
        eq(ieps.tenantId, tenantId),
        eq(goals.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt));

  return Response.json({ studentId, goals: rows });
}
