// Single-student GET and PATCH for the dashboard's student detail page.

import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { eligibilityCategoryEnum, students } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";

const eligibilityValues = eligibilityCategoryEnum.enumValues;

const patchSchema = z.object({
  legalName: z.string().trim().min(1).optional(),
  preferredName: z.string().trim().min(1).nullable().optional(),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
    .nullable()
    .optional(),
  gradeLevel: z.string().trim().min(1).nullable().optional(),
  eligibilityCategories: z.array(z.enum(eligibilityValues)).optional(),
  isEmergentBilingual: z.boolean().optional(),
});

export type StudentPatch = z.infer<typeof patchSchema>;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [row] = await db
    .select()
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)));
  if (!row) {
    return Response.json({ error: "student_not_found" }, { status: 404 });
  }
  return Response.json({ student: row });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;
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
    .update(students)
    .set(updates)
    .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
    .returning();
  if (!updated) {
    return Response.json({ error: "student_not_found" }, { status: 404 });
  }
  return Response.json({ student: updated });
}
