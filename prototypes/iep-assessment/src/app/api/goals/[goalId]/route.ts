// PATCH a goal's editable fields + GET a single goal.
//
// v3 surface — currently lets the user edit the four critical components
// (timeframe / conditions / observable_behavior / criterion) plus the
// statement, baseline, and target. measurement_type is INTENTIONALLY NOT
// editable: changing it after interactions exist would invalidate the
// historical result columns. v3+ will add a goal-versioning flow for that.
//
// Tenant scoping: resolved server-side via getActiveTenantId(). v1 is
// pre-auth and operates on a single seeded tenant. When a session/auth
// layer lands, the active-tenant helper switches to session.tenantId and
// this surface stays the same shape.

import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { goalDomainEnum, goals } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

// `.min(1).nullable().optional()` accepts: a non-empty string, an explicit
// null (clear the value), or an omitted key. Bare `z.string().nullable()`
// accepts "" which writes a blank to the column — we don't want that.
// `.trim()` keeps whitespace-only out.
const nullableNonEmptyString = z
  .string()
  .trim()
  .min(1)
  .nullable()
  .optional();

// domain is editable; measurementType is intentionally NOT editable here.
// Once interactions exist for a goal, switching its measurement type would
// invalidate the historical result columns. The goal builder's UI shows
// the measurement-type ToggleGroup as locked when the user opens an
// existing goal; the schema enforces it server-side too. v3+ adds a
// goal-versioning flow that creates a new goalId for a measurement-type
// change.
const patchSchema = z.object({
  statement: z.string().trim().min(1).optional(),
  baseline: nullableNonEmptyString,
  target: nullableNonEmptyString,
  timeframe: nullableNonEmptyString,
  conditions: nullableNonEmptyString,
  observableBehavior: nullableNonEmptyString,
  criterion: nullableNonEmptyString,
  domain: z.enum(goalDomainEnum.enumValues).optional(),
});

export type GoalPatch = z.infer<typeof patchSchema>;
export { patchSchema as goalPatchSchema };

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ goalId: string }> },
) {
  const { goalId } = await params;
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

  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [updated] = await db
    .update(goals)
    .set(updates)
    .where(and(eq(goals.id, goalId), eq(goals.tenantId, tenantId)))
    .returning();

  if (!updated) {
    // 404 on either "doesn't exist" or "not in your tenant" — refuse to
    // distinguish so the route isn't a UUID-confirming oracle.
    return Response.json({ error: "goal_not_found" }, { status: 404 });
  }
  return Response.json({ goal: updated });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ goalId: string }> },
) {
  const { goalId } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [row] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.tenantId, tenantId)));
  if (!row) {
    return Response.json({ error: "goal_not_found" }, { status: 404 });
  }
  return Response.json({ goal: row });
}
