// /goals/new?studentId=… — author a new goal in the templatical-style
// builder. Server-loads the student so the builder header can show the
// name. Routing without a studentId redirects to the caseload — goals
// can only be authored against a student.

import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { students } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";
import { GoalBuilder } from "@/components/dashboard/goal-builder";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export default async function NewGoalPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  const { studentId } = await searchParams;
  if (!studentId) redirect("/students");
  // Validate before sending to Drizzle — `eq(uuid, "garbage")` throws a
  // pg syntax error and renders the 500 page; treat malformed input as
  // not-found (or a redirect to caseload) instead.
  if (!uuidSchema.safeParse(studentId).success) notFound();

  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .where(
      and(eq(students.id, studentId), eq(students.tenantId, tenantId)),
    );
  if (!student) notFound();

  return (
    <GoalBuilder
      studentId={student.id}
      studentDisplayName={student.preferredName || student.legalName}
    />
  );
}
