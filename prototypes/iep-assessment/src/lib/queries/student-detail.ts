// Loads everything the student detail page needs in one round of parallel
// queries. Server-only — touches the DB directly, do not import from a
// Client Component.

import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goals,
  iepVersions,
  ieps,
  interactions,
  students,
  supportObligations,
} from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";
import type { EligibilityValue } from "@/components/dashboard/eligibility-picker";

export type StudentDetail = {
  student: {
    id: string;
    legalName: string;
    preferredName: string | null;
    dob: string | null;
    gradeLevel: string | null;
    eligibilityCategories: EligibilityValue[];
    isEmergentBilingual: boolean;
  };
  activeIepVersionId: string | null;
  goals: {
    id: string;
    domain: string;
    statement: string;
    measurementType: string;
    target: string | null;
    criterionValue: string | null;
    criterionUnit: string | null;
    displayOrder: number | null;
  }[];
  supports: {
    id: string;
    supportType: string;
    description: string;
    settingScope: string | null;
    frequency: string | null;
  }[];
  recentInteractions: {
    id: string;
    capturedAt: string;
    goalId: string;
    promptLevel: string;
    resultValue: string | null;
    resultTrialsCorrect: number | null;
    resultTrialsTotal: number | null;
    setting: string | null;
  }[];
  progress: {
    goalId: string;
    statement: string;
    measurementType: string;
    weeks: { bucket: string; value: number }[];
  }[];
};

export async function getStudentDetail(
  studentId: string,
): Promise<StudentDetail | null> {
  const db = getDb();
  const tenantId = await getActiveTenantId();

  const [studentRow] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      dob: students.dob,
      gradeLevel: students.gradeLevel,
      eligibilityCategories: students.eligibilityCategories,
      isEmergentBilingual: students.isEmergentBilingual,
    })
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)));
  if (!studentRow) return null;

  const [activeVersion] = await db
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

  const [goalRows, supportRows, interactionRows, progressBuckets] =
    await Promise.all([
      activeVersion
        ? db
            .select({
              id: goals.id,
              domain: goals.domain,
              statement: goals.statement,
              measurementType: goals.measurementType,
              target: goals.target,
              criterionValue: goals.criterionValue,
              criterionUnit: goals.criterionUnit,
              displayOrder: goals.displayOrder,
            })
            .from(goals)
            .where(
              and(
                eq(goals.iepVersionId, activeVersion.id),
                eq(goals.tenantId, tenantId),
              ),
            )
            // Postgres ASC puts NULLs last by default, but unordered rows
            // are otherwise non-deterministic. Coalesce + tiebreak on id
            // gives a stable order: ordered rows first (in their order),
            // unordered rows last in id-ascending order.
            .orderBy(
              asc(
                sql`coalesce(${goals.displayOrder}, 2147483647)`,
              ),
              asc(goals.id),
            )
        : Promise.resolve([]),
      activeVersion
        ? db
            .select({
              id: supportObligations.id,
              supportType: supportObligations.supportType,
              description: supportObligations.description,
              settingScope: supportObligations.settingScope,
              frequency: supportObligations.frequency,
            })
            .from(supportObligations)
            .where(
              and(
                eq(supportObligations.iepVersionId, activeVersion.id),
                eq(supportObligations.tenantId, tenantId),
              ),
            )
            // Same NULL-handling reasoning as goals above. Tiebreaker
            // is createdAt so newly-added unordered supports show up at
            // the bottom in insertion order.
            .orderBy(
              asc(
                sql`coalesce(${supportObligations.displayOrder}, 2147483647)`,
              ),
              asc(supportObligations.createdAt),
            )
        : Promise.resolve([]),
      db
        .select({
          id: interactions.id,
          capturedAt: interactions.capturedAt,
          goalId: interactions.goalId,
          promptLevel: interactions.promptLevel,
          resultValue: interactions.resultValue,
          resultTrialsCorrect: interactions.resultTrialsCorrect,
          resultTrialsTotal: interactions.resultTrialsTotal,
          setting: interactions.setting,
        })
        .from(interactions)
        .where(
          and(
            eq(interactions.studentId, studentId),
            eq(interactions.tenantId, tenantId),
          ),
        )
        .orderBy(desc(interactions.capturedAt))
        .limit(20),
      db
        .select({
          goalId: interactions.goalId,
          bucket:
            sql<string>`date_trunc('week', ${interactions.capturedAt})::text`.as(
              "bucket",
            ),
          mean: sql<number | null>`avg(${interactions.resultValue})`.as("mean"),
          cnt: sql<number>`count(*)`.as("cnt"),
        })
        .from(interactions)
        .where(
          and(
            eq(interactions.tenantId, tenantId),
            eq(interactions.studentId, studentId),
            sql`${interactions.capturedAt} >= now() - interval '12 weeks'`,
          ),
        )
        .groupBy(interactions.goalId, sql`bucket`),
    ]);

  const byGoal = new Map<string, { bucket: string; value: number }[]>();
  for (const r of progressBuckets) {
    const arr = byGoal.get(r.goalId) ?? [];
    arr.push({
      bucket: r.bucket,
      value: r.mean !== null ? Number(r.mean) : Number(r.cnt),
    });
    byGoal.set(r.goalId, arr);
  }
  const progress = goalRows.map((g) => ({
    goalId: g.id,
    statement: g.statement,
    measurementType: g.measurementType,
    weeks: (byGoal.get(g.id) ?? []).sort((a, b) =>
      a.bucket.localeCompare(b.bucket),
    ),
  }));

  return {
    student: {
      ...studentRow,
      eligibilityCategories:
        (studentRow.eligibilityCategories as EligibilityValue[] | null) ?? [],
    },
    activeIepVersionId: activeVersion?.id ?? null,
    goals: goalRows.map((g) => ({
      ...g,
      criterionValue: g.criterionValue !== null ? String(g.criterionValue) : null,
    })),
    supports: supportRows,
    recentInteractions: interactionRows.map((i) => ({
      ...i,
      capturedAt: i.capturedAt.toISOString(),
      resultValue: i.resultValue !== null ? String(i.resultValue) : null,
    })),
    progress,
  };
}
