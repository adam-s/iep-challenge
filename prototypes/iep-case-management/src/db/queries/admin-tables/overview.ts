import "server-only";
import { count, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  auditLogs,
  iepVersions,
  ieps,
  orgUnits,
  persons,
  roleAssignments,
  students,
} from "@/db/schema";

export interface AdminOpsOverview {
  studentsTotal: number;
  staffTotal: number;
  schoolsTotal: number;
  iepsTotal: number;
  iepVersionsDraft: number;
  auditEventsTotal: number;
}

export async function getAdminOpsOverview(tenantId: string): Promise<AdminOpsOverview> {
  const db = getDb();
  const [studentsRow] = await db
    .select({ n: count() })
    .from(students)
    .where(eq(students.tenantId, tenantId));

  const [staffRow] = await db
    .select({ n: sql<number>`count(distinct ${roleAssignments.personId})` })
    .from(roleAssignments)
    .where(eq(roleAssignments.tenantId, tenantId));

  const [schoolsRow] = await db
    .select({ n: count() })
    .from(orgUnits)
    .where(sql`${orgUnits.tenantId} = ${tenantId} and ${orgUnits.type} = 'school'`);

  const [iepsRow] = await db
    .select({ n: count() })
    .from(ieps)
    .where(eq(ieps.tenantId, tenantId));

  const [draftRow] = await db
    .select({ n: count() })
    .from(iepVersions)
    .where(sql`${iepVersions.tenantId} = ${tenantId} and ${iepVersions.approvalState} = 'draft'`);

  const [auditRow] = await db
    .select({ n: count() })
    .from(auditLogs)
    .where(eq(auditLogs.tenantId, tenantId));

  // Suppress unused warnings if any branch returns undefined.
  void persons;
  return {
    studentsTotal: Number(studentsRow?.n ?? 0),
    staffTotal: Number(staffRow?.n ?? 0),
    schoolsTotal: Number(schoolsRow?.n ?? 0),
    iepsTotal: Number(iepsRow?.n ?? 0),
    iepVersionsDraft: Number(draftRow?.n ?? 0),
    auditEventsTotal: Number(auditRow?.n ?? 0),
  };
}
