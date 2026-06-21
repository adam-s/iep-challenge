// GET + POST support_obligations for a student.
//
// GET resolves the student's active IEP version (the most-recent
// iepVersions row on the student's most-recent active IEP) and returns
// support_obligations attached to that version, ordered by displayOrder
// then createdAt.
//
// POST attaches a new support to that active version. If the student has
// no active IEP version yet, returns 409 with a helpful error.

import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  iepVersions,
  ieps,
  responsiblePartyKindEnum,
  supportObligations,
  supportTypeEnum,
} from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

const supportTypeValues = supportTypeEnum.enumValues;
const responsiblePartyKindValues = responsiblePartyKindEnum.enumValues;

const createSchema = z.object({
  supportType: z.enum(supportTypeValues),
  description: z.string().trim().min(1),
  settingScope: z.string().trim().min(1).nullable().optional(),
  frequency: z.string().trim().min(1).nullable().optional(),
  conditions: z.string().trim().min(1).nullable().optional(),
  responsiblePartyKind: z
    .enum(responsiblePartyKindValues)
    .nullable()
    .optional(),
  responsiblePartyId: z.string().uuid().nullable().optional(),
});

export type SupportCreate = z.infer<typeof createSchema>;

async function resolveActiveIepVersionId(
  db: ReturnType<typeof getDb>,
  tenantId: string,
  studentId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ id: iepVersions.id })
    .from(iepVersions)
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(ieps.studentId, studentId),
        eq(ieps.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt))
    .limit(1);
  return row?.id ?? null;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const versionId = await resolveActiveIepVersionId(db, tenantId, studentId);
  if (!versionId) return Response.json({ supports: [] });

  const rows = await db
    .select()
    .from(supportObligations)
    .where(
      and(
        eq(supportObligations.iepVersionId, versionId),
        eq(supportObligations.tenantId, tenantId),
      ),
    )
    .orderBy(
      asc(sql`coalesce(${supportObligations.displayOrder}, 2147483647)`),
      asc(supportObligations.createdAt),
    );
  return Response.json({ supports: rows, iepVersionId: versionId });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;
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
  const versionId = await resolveActiveIepVersionId(db, tenantId, studentId);
  if (!versionId) {
    return Response.json(
      {
        error: "no_active_iep_version",
        hint:
          "create an active IEP and at least one IEP version on this student before attaching supports",
      },
      { status: 409 },
    );
  }
  const [inserted] = await db
    .insert(supportObligations)
    .values({
      tenantId,
      iepVersionId: versionId,
      supportType: parsed.data.supportType,
      description: parsed.data.description,
      settingScope: parsed.data.settingScope ?? undefined,
      frequency: parsed.data.frequency ?? undefined,
      conditions: parsed.data.conditions ?? undefined,
      responsiblePartyKind: parsed.data.responsiblePartyKind ?? undefined,
      responsiblePartyId: parsed.data.responsiblePartyId ?? undefined,
    })
    .returning();
  return Response.json({ support: inserted }, { status: 201 });
}
