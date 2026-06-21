import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { priorWrittenNotices, students } from "@/db/schema";
import { latestAdminReturn, type AdminReturnEntry } from "@/lib/pwn/returns";

export interface ReturnedPwnRow {
  pwnId: string;
  studentId: string;
  studentName: string;
  latestReturn: AdminReturnEntry;
}

export async function listReturnedPwnsForDrafter(
  tenantId: string,
  drafterPersonId: string,
): Promise<ReturnedPwnRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      pwnId: priorWrittenNotices.id,
      studentId: priorWrittenNotices.studentId,
      legalName: students.legalName,
      preferredName: students.preferredName,
      metadata: priorWrittenNotices.metadata,
    })
    .from(priorWrittenNotices)
    .innerJoin(students, eq(students.id, priorWrittenNotices.studentId))
    .where(
      and(
        eq(priorWrittenNotices.tenantId, tenantId),
        eq(priorWrittenNotices.status, "drafted"),
        eq(priorWrittenNotices.draftedByPersonId, drafterPersonId),
        sql`jsonb_array_length(coalesce(${priorWrittenNotices.metadata}->'adminReturns', '[]'::jsonb)) > 0`,
      ),
    );

  const out: ReturnedPwnRow[] = [];
  for (const r of rows) {
    const latest = latestAdminReturn(r.metadata);
    if (!latest) continue;
    out.push({
      pwnId: r.pwnId,
      studentId: r.studentId,
      studentName: r.preferredName ?? r.legalName,
      latestReturn: latest,
    });
  }
  out.sort(
    (a, b) =>
      new Date(b.latestReturn.at).getTime() -
      new Date(a.latestReturn.at).getTime(),
  );
  return out;
}

export async function findReturnedPwnForStudent(
  tenantId: string,
  drafterPersonId: string,
  studentId: string,
): Promise<ReturnedPwnRow | null> {
  const all = await listReturnedPwnsForDrafter(tenantId, drafterPersonId);
  return all.find((r) => r.studentId === studentId) ?? null;
}
