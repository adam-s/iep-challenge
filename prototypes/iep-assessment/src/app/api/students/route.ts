// Students collection endpoint.
//
// GET: returns enriched caseload rows. The body of the work lives in
// lib/queries/caseload.ts so the /students server component shares it.
// POST: creates a new student in the active tenant.

import { z } from "zod";
import { getDb } from "@/db/client";
import { eligibilityCategoryEnum, students } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";
import { getCaseload } from "@/lib/queries/caseload";

const eligibilityValues = eligibilityCategoryEnum.enumValues;

const createSchema = z.object({
  legalName: z.string().trim().min(1),
  preferredName: z.string().trim().min(1).optional(),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
    .optional(),
  gradeLevel: z.string().trim().min(1).optional(),
  eligibilityCategories: z.array(z.enum(eligibilityValues)).optional(),
  isEmergentBilingual: z.boolean().optional(),
});

export type StudentCreate = z.infer<typeof createSchema>;

export async function GET() {
  const rows = await getCaseload();
  return Response.json({ students: rows });
}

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
  const [inserted] = await db
    .insert(students)
    .values({
      tenantId,
      legalName: parsed.data.legalName,
      preferredName: parsed.data.preferredName,
      dob: parsed.data.dob,
      gradeLevel: parsed.data.gradeLevel,
      eligibilityCategories: parsed.data.eligibilityCategories ?? [],
      isEmergentBilingual: parsed.data.isEmergentBilingual ?? false,
    })
    .returning();
  return Response.json({ student: inserted }, { status: 201 });
}
