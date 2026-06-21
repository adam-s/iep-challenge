// /goals/[goalId] — edit an existing goal in the templatical-style
// builder. Server-loads the goal + its owning student so the Client
// Component gets its `initial` populated.

import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { goals, iepVersions, ieps, students } from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";
import { GoalBuilder } from "@/components/dashboard/goal-builder";
import type {
  GoalDomain,
  MeasurementType,
} from "@/lib/phrase-palette";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export default async function EditGoalPage({
  params,
}: {
  params: Promise<{ goalId: string }>;
}) {
  const { goalId } = await params;
  // Validate before sending to Drizzle to avoid a 500 on garbage input.
  if (!uuidSchema.safeParse(goalId).success) notFound();
  const tenantId = await getActiveTenantId();
  const db = getDb();

  const [goal] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.tenantId, tenantId)));
  if (!goal) notFound();

  // Walk goal → iepVersion → iep → student so the builder header can
  // show the student name and the save flow knows where to navigate.
  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .innerJoin(ieps, eq(ieps.studentId, students.id))
    .innerJoin(iepVersions, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(iepVersions.id, goal.iepVersionId),
        eq(students.tenantId, tenantId),
      ),
    )
    .limit(1);
  if (!student) notFound();

  return (
    <GoalBuilder
      studentId={student.id}
      studentDisplayName={student.preferredName || student.legalName}
      initial={{
        goalId: goal.id,
        domain: goal.domain as GoalDomain,
        measurementType: goal.measurementType as MeasurementType,
        statement: goal.statement,
        timeframe: goal.timeframe,
        conditions: goal.conditions,
        observableBehavior: goal.observableBehavior,
        criterion: goal.criterion,
      }}
    />
  );
}
