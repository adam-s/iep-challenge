"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { students } from "@/db/schema";
import { getActingPersona } from "@/lib/rights/persona";
import { getActiveTenantId } from "@/db/queries/tenant";
import { recordAudit } from "@/lib/audit";
import { DEBUG } from "@/lib/debug";

const UpdateStudentBio = z.object({
  studentId: z.string().uuid(),
  preferredName: z.string().max(120).optional().nullable(),
  gradeLevel: z.string().max(20).optional().nullable(),
  status: z.string().max(40).optional().nullable(),
  primaryLanguage: z.string().max(20).optional(),
});

export interface UpdateBioResult {
  ok: boolean;
  error?: string;
}

export async function updateStudentBio(formData: FormData): Promise<UpdateBioResult> {
  const persona = await getActingPersona();
  if (persona.kind !== "administrator") {
    return { ok: false, error: "Forbidden — administrator persona required." };
  }

  const parsed = UpdateStudentBio.safeParse({
    studentId: formData.get("studentId"),
    preferredName: nullishString(formData.get("preferredName")),
    gradeLevel: nullishString(formData.get("gradeLevel")),
    status: nullishString(formData.get("status")),
    primaryLanguage: nullishString(formData.get("primaryLanguage")) ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.message };
  }

  const tenantId = await getActiveTenantId();
  const db = getDb();

  const before = await db
    .select()
    .from(students)
    .where(and(eq(students.tenantId, tenantId), eq(students.id, parsed.data.studentId)))
    .limit(1);
  if (before.length === 0) {
    return { ok: false, error: "Student not found." };
  }

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.preferredName !== undefined) update.preferredName = parsed.data.preferredName;
  if (parsed.data.gradeLevel !== undefined) update.gradeLevel = parsed.data.gradeLevel;
  if (parsed.data.status !== undefined && parsed.data.status !== null) {
    update.status = parsed.data.status;
  }
  if (parsed.data.primaryLanguage !== undefined && parsed.data.primaryLanguage !== null) {
    update.primaryLanguage = parsed.data.primaryLanguage;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(students)
      .set(update)
      .where(and(eq(students.tenantId, tenantId), eq(students.id, parsed.data.studentId)));
    await recordAudit(tx, {
      tenantId,
      actorPersonId: persona.personId,
      action: "admin.student.bio_updated",
      resourceKind: "student",
      resourceId: parsed.data.studentId,
      before: {
        preferredName: before[0].preferredName,
        gradeLevel: before[0].gradeLevel,
        status: before[0].status,
        primaryLanguage: before[0].primaryLanguage,
      },
      after: {
        preferredName:
          parsed.data.preferredName !== undefined ? parsed.data.preferredName : before[0].preferredName,
        gradeLevel:
          parsed.data.gradeLevel !== undefined ? parsed.data.gradeLevel : before[0].gradeLevel,
        status: parsed.data.status ?? before[0].status,
        primaryLanguage: parsed.data.primaryLanguage ?? before[0].primaryLanguage,
      },
      metadata: { surface: "ops/students/bio" },
    });
  });

  DEBUG("admin-action", "student bio updated", () => ({
    studentId: parsed.data.studentId,
    actor: persona.personId,
  }));

  revalidatePath(`/ops/students/${parsed.data.studentId}`);
  return { ok: true };
}

const CreateStudent = z.object({
  legalName: z.string().min(1).max(120),
  preferredName: z.string().max(120).optional().nullable(),
  gradeLevel: z.string().max(20).optional().nullable(),
  primaryLanguage: z.string().max(20).optional(),
  eligibilityType: z.string().max(40).optional(),
});

export interface CreateStudentResult {
  ok: boolean;
  error?: string;
  studentId?: string;
}

export async function createStudent(formData: FormData): Promise<CreateStudentResult> {
  const persona = await getActingPersona();
  if (persona.kind !== "administrator") {
    return { ok: false, error: "Forbidden — administrator persona required." };
  }
  const parsed = CreateStudent.safeParse({
    legalName: formData.get("legalName"),
    preferredName: nullishString(formData.get("preferredName")),
    gradeLevel: nullishString(formData.get("gradeLevel")),
    primaryLanguage: nullishString(formData.get("primaryLanguage")) ?? undefined,
    eligibilityType: nullishString(formData.get("eligibilityType")) ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.message };
  }

  const tenantId = await getActiveTenantId();
  const db = getDb();

  let newId: string | undefined;
  await db.transaction(async (tx) => {
    const insertValues: Record<string, unknown> = {
      tenantId,
      legalName: parsed.data.legalName,
      preferredName: parsed.data.preferredName,
      gradeLevel: parsed.data.gradeLevel,
    };
    if (parsed.data.primaryLanguage) insertValues.primaryLanguage = parsed.data.primaryLanguage;
    if (parsed.data.eligibilityType) {
      insertValues.eligibilityType = parsed.data.eligibilityType;
    }
    const [row] = await tx
      .insert(students)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .values(insertValues as any)
      .returning({ id: students.id });
    newId = row.id;
    await recordAudit(tx, {
      tenantId,
      actorPersonId: persona.personId,
      action: "admin.student.created",
      resourceKind: "student",
      resourceId: row.id,
      after: {
        legalName: parsed.data.legalName,
        preferredName: parsed.data.preferredName,
        gradeLevel: parsed.data.gradeLevel,
        primaryLanguage: parsed.data.primaryLanguage,
        eligibilityType: parsed.data.eligibilityType,
      },
      metadata: { surface: "ops/students/new" },
    });
  });

  DEBUG("admin-action", "student created", () => ({
    studentId: newId,
    actor: persona.personId,
  }));

  revalidatePath("/ops/students");
  if (newId) redirect(`/ops/students/${newId}`);
  return { ok: true, studentId: newId };
}

function nullishString(v: FormDataEntryValue | null): string | null | undefined {
  if (v === null) return undefined;
  if (typeof v !== "string") return undefined;
  const trimmed = v.trim();
  return trimmed === "" ? null : trimmed;
}
