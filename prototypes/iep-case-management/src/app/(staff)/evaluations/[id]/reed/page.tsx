import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { evaluations, reedRecords, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { deriveVisibility } from "@/lib/rights/derive";
import { ReedEditor } from "./ReedEditor";

/**
 * OBL-006 — REED editor surface. §300.305(a)(1)(i) requires the team to
 * review existing data across each evaluation area before deciding
 * whether additional assessments are needed. The editor captures the
 * 7-area closed checklist into reedRecords.metadata.evaluationAreas
 * alongside attendees, parent-informed timestamp, and overall rationale.
 */
export default async function ReedEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");

  const db = getDb();
  const [evalRow] = await db
    .select({
      id: evaluations.id,
      studentId: evaluations.studentId,
      studentLegalName: students.legalName,
      studentPreferredName: students.preferredName,
    })
    .from(evaluations)
    .innerJoin(students, eq(students.id, evaluations.studentId))
    .where(and(eq(evaluations.tenantId, tenantId), eq(evaluations.id, id)))
    .limit(1);
  if (!evalRow) notFound();

  if (persona.kind !== "administrator") {
    const edges = await getTenantStoredEdges(tenantId);
    const scope = deriveVisibility(persona, edges);
    if (!scope.studentIds.has(evalRow.studentId)) notFound();
  }

  // Existing REED, if any — the editor preloads from it so "Update REED"
  // doesn't blank the team's prior decisions.
  const [existing] = await db
    .select()
    .from(reedRecords)
    .where(
      and(
        eq(reedRecords.tenantId, tenantId),
        eq(reedRecords.evaluationId, id),
      ),
    )
    .limit(1);

  const studentName =
    evalRow.studentPreferredName ?? evalRow.studentLegalName;

  return (
    <ReedEditor
      evaluationId={id}
      studentId={evalRow.studentId}
      studentName={studentName}
      existing={
        existing
          ? {
              conductedAt: existing.conductedAt
                ? existing.conductedAt.toString()
                : null,
              attendees: existing.attendees,
              additionalAssessmentsNeeded:
                existing.additionalAssessmentsNeeded,
              rationale: existing.rationale,
              parentInformedAt: existing.parentInformedOfRightToRequestAt
                ? existing.parentInformedOfRightToRequestAt.toString()
                : null,
              metadata: existing.metadata as Record<string, unknown>,
            }
          : null
      }
    />
  );
}
