// POST /api/goals — create a new goal on the active IEP version of a
// student. Resolves both tenant and active version server-side so the
// client never sends a tenant or version UUID.

import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  goalDomainEnum,
  goals,
  iepVersions,
  ieps,
  measurementTypeEnum,
} from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

const goalDomainValues = goalDomainEnum.enumValues;
const measurementTypeValues = measurementTypeEnum.enumValues;

const nonEmpty = z.string().trim().min(1);
const nullableNonEmpty = nonEmpty.nullable().optional();

const createSchema = z.object({
  studentId: z.string().uuid(),
  domain: z.enum(goalDomainValues),
  measurementType: z.enum(measurementTypeValues),
  statement: nonEmpty,
  baseline: nullableNonEmpty,
  target: nullableNonEmpty,
  timeframe: nullableNonEmpty,
  conditions: nullableNonEmpty,
  observableBehavior: nullableNonEmpty,
  criterion: nullableNonEmpty,
  criterionValue: z.string().regex(/^-?\d+(\.\d+)?$/).nullable().optional(),
  criterionUnit: nullableNonEmpty,
  reportingCadence: nullableNonEmpty,
});

export type GoalCreate = z.infer<typeof createSchema>;
export { createSchema as goalCreateSchema };

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_body", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const tenantId = await getActiveTenantId();
  const db = getDb();

  // Resolve the student's most-recent non-superseded version of the active
  // IEP. Goals attach to a version, never directly to an IEP — versions
  // matter and a version-less goal would orphan its interactions when a
  // new version supersedes the current one.
  const [activeVersion] = await db
    .select({ id: iepVersions.id })
    .from(iepVersions)
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(ieps.studentId, parsed.data.studentId),
        eq(ieps.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt))
    .limit(1);

  if (!activeVersion) {
    return Response.json(
      {
        error: "no_active_iep_version",
        hint:
          "create an active IEP and at least one IEP version on this student before authoring goals",
      },
      { status: 409 },
    );
  }

  const [inserted] = await db
    .insert(goals)
    .values({
      tenantId,
      iepVersionId: activeVersion.id,
      domain: parsed.data.domain,
      measurementType: parsed.data.measurementType,
      statement: parsed.data.statement,
      baseline: parsed.data.baseline ?? undefined,
      target: parsed.data.target ?? undefined,
      timeframe: parsed.data.timeframe ?? undefined,
      conditions: parsed.data.conditions ?? undefined,
      observableBehavior: parsed.data.observableBehavior ?? undefined,
      criterion: parsed.data.criterion ?? undefined,
      criterionValue: parsed.data.criterionValue ?? undefined,
      criterionUnit: parsed.data.criterionUnit ?? undefined,
      reportingCadence: parsed.data.reportingCadence ?? undefined,
    })
    .returning();

  return Response.json({ goal: inserted }, { status: 201 });
}
