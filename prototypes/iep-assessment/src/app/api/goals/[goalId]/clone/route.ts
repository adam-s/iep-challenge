// POST /api/goals/[goalId]/clone — copy a goal onto another student's
// active IEP version. Used by the M3 cross-student / cross-version DnD;
// landing the route here in M2 keeps the URL stable.
//
// Always clones, never moves. Goals own their interactions via
// goalId; moving a goal would orphan its history. The cloned row gets
// a fresh UUID, re-points iep_version_id at the receiving student's
// active version, and stamps `metadata.clonedFromGoalId` so a future
// "originated from Maya's IEP" attribution can render.

import { and, desc, eq, isNull } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { goals, iepVersions, ieps } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

const cloneBody = z.object({
  // Target student. The clone re-points iep_version_id to the active
  // version of THIS student.
  targetStudentId: z.string().uuid(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ goalId: string }> },
) {
  const { goalId } = await params;
  const body = await req.json().catch(() => null);
  const parsed = cloneBody.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_body", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const tenantId = await getActiveTenantId();
  const db = getDb();

  const [source] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.tenantId, tenantId)));
  if (!source) {
    return Response.json({ error: "goal_not_found" }, { status: 404 });
  }

  const [activeVersion] = await db
    .select({ id: iepVersions.id })
    .from(iepVersions)
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(ieps.studentId, parsed.data.targetStudentId),
        eq(ieps.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt))
    .limit(1);
  if (!activeVersion) {
    return Response.json(
      { error: "target_student_has_no_active_iep_version" },
      { status: 409 },
    );
  }

  // Re-stamp identity, re-point at the target version, drop displayOrder
  // (the receiving student reorders separately), and record provenance
  // in metadata so a future "originated from Maya's IEP" attribution
  // can render.
  const [cloned] = await db
    .insert(goals)
    .values({
      tenantId: source.tenantId,
      iepVersionId: activeVersion.id,
      domain: source.domain,
      measurementType: source.measurementType,
      statement: source.statement,
      baseline: source.baseline ?? undefined,
      target: source.target ?? undefined,
      measurementMethod: source.measurementMethod ?? undefined,
      criterionValue: source.criterionValue ?? undefined,
      criterionUnit: source.criterionUnit ?? undefined,
      reportingCadence: source.reportingCadence ?? undefined,
      timeframe: source.timeframe ?? undefined,
      conditions: source.conditions ?? undefined,
      observableBehavior: source.observableBehavior ?? undefined,
      criterion: source.criterion ?? undefined,
      teksAlignment: source.teksAlignment ?? undefined,
      essenceStatement: source.essenceStatement ?? undefined,
      ownerKind: source.ownerKind ?? undefined,
      ownerId: source.ownerId ?? undefined,
      metadata: {
        ...(source.metadata ?? {}),
        // Append to a chain so cloning a clone preserves provenance:
        // Maya → Jaylen → Aaliyah reads as
        // [maya_goal_id, jaylen_goal_id] on Aaliyah's clone.
        // Singular `clonedFromGoalId` (legacy) is dropped here in favor
        // of the array; nothing reads the singular field yet.
        clonedFromGoalIds: [
          ...(((source.metadata?.clonedFromGoalIds as string[] | undefined) ??
            []) as string[]),
          source.id,
        ],
      },
    })
    .returning();

  return Response.json({ goal: cloned }, { status: 201 });
}
