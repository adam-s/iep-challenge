// PATCH and DELETE for a single support_obligations row.

import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  responsiblePartyKindEnum,
  supportObligations,
  supportTypeEnum,
} from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

const supportTypeValues = supportTypeEnum.enumValues;
const responsiblePartyKindValues = responsiblePartyKindEnum.enumValues;

const patchSchema = z.object({
  supportType: z.enum(supportTypeValues).optional(),
  description: z.string().trim().min(1).optional(),
  settingScope: z.string().trim().min(1).nullable().optional(),
  frequency: z.string().trim().min(1).nullable().optional(),
  conditions: z.string().trim().min(1).nullable().optional(),
  responsiblePartyKind: z
    .enum(responsiblePartyKindValues)
    .nullable()
    .optional(),
  responsiblePartyId: z.string().uuid().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ supportId: string }> },
) {
  const { supportId } = await params;
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_body", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const updates: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data)) {
    if (v !== undefined) updates[k] = v;
  }
  if (Object.keys(updates).length === 0) {
    return Response.json({ error: "no_fields_to_update" }, { status: 400 });
  }
  updates.updatedAt = new Date();
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [updated] = await db
    .update(supportObligations)
    .set(updates)
    .where(
      and(
        eq(supportObligations.id, supportId),
        eq(supportObligations.tenantId, tenantId),
      ),
    )
    .returning();
  if (!updated) {
    return Response.json({ error: "support_not_found" }, { status: 404 });
  }
  return Response.json({ support: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ supportId: string }> },
) {
  const { supportId } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [removed] = await db
    .delete(supportObligations)
    .where(
      and(
        eq(supportObligations.id, supportId),
        eq(supportObligations.tenantId, tenantId),
      ),
    )
    .returning();
  if (!removed) {
    return Response.json({ error: "support_not_found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
