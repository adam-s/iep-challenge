// Caseload enrichment query. Shared between /app/api/students/route.ts (GET)
// and the server-rendered /students page. Server-only — touches the DB
// directly, so do not import from a Client Component.

import "server-only";
import { and, count, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goals,
  iepVersions,
  ieps,
  interactions,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/lib/active-tenant";
import { decideTrend, isStale } from "@/lib/caseload-helpers";
import type { EligibilityValue } from "@/components/dashboard/eligibility-picker";

export type CaseloadRow = {
  id: string;
  legalName: string;
  preferredName: string | null;
  gradeLevel: string | null;
  eligibilityCategories: EligibilityValue[];
  isEmergentBilingual: boolean;
  activeGoalCount: number;
  lastLoggedAt: string | null;
  trend7: "up" | "flat" | "down";
  recent7Count: number;
  prior7Count: number;
};

export async function getCaseload(): Promise<CaseloadRow[]> {
  const db = getDb();
  const tenantId = await getActiveTenantId();

  const rows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
      eligibilityCategories: students.eligibilityCategories,
      isEmergentBilingual: students.isEmergentBilingual,
    })
    .from(students)
    .where(eq(students.tenantId, tenantId))
    .orderBy(desc(students.createdAt));

  if (rows.length === 0) return [];

  // Goals on the student's most-recent non-superseded IEP version of any
  // active IEP. Excluding superseded versions matters: an active IEP can
  // carry historical version rows whose goals are no longer in force; the
  // dashboard's "Active goals" tile must not double-count them.
  const goalCounts = await db
    .select({
      studentId: ieps.studentId,
      goalCount: count(goals.id).as("goal_count"),
    })
    .from(goals)
    .innerJoin(iepVersions, eq(goals.iepVersionId, iepVersions.id))
    .innerJoin(ieps, eq(iepVersions.iepId, ieps.id))
    .where(
      and(
        eq(goals.tenantId, tenantId),
        eq(ieps.status, "active"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .groupBy(ieps.studentId);

  const goalCountByStudent = new Map(
    goalCounts.map((r) => [r.studentId, Number(r.goalCount)]),
  );

  const lastLogged = await db
    .select({
      studentId: interactions.studentId,
      capturedAt: sql<string>`max(${interactions.capturedAt})`.as("captured_at"),
    })
    .from(interactions)
    .where(eq(interactions.tenantId, tenantId))
    .groupBy(interactions.studentId);

  const lastLoggedByStudent = new Map(
    lastLogged.map((r) => [r.studentId, r.capturedAt]),
  );

  const last14Days = sql`now() - interval '14 days'`;
  const trendRows = await db
    .select({
      studentId: interactions.studentId,
      bucket: sql<string>`(case
        when ${interactions.capturedAt} >= now() - interval '7 days' then 'recent'
        when ${interactions.capturedAt} >= now() - interval '14 days' then 'prior'
        else 'older' end)`.as("bucket"),
      cnt: count(interactions.id).as("cnt"),
    })
    .from(interactions)
    .where(
      and(
        eq(interactions.tenantId, tenantId),
        gte(interactions.capturedAt, last14Days),
      ),
    )
    .groupBy(interactions.studentId, sql`bucket`);

  const trendByStudent = new Map<string, { recent: number; prior: number }>();
  for (const r of trendRows) {
    const entry = trendByStudent.get(r.studentId) ?? { recent: 0, prior: 0 };
    if (r.bucket === "recent") entry.recent = Number(r.cnt);
    if (r.bucket === "prior") entry.prior = Number(r.cnt);
    trendByStudent.set(r.studentId, entry);
  }

  return rows.map((s) => {
    const t = trendByStudent.get(s.id) ?? { recent: 0, prior: 0 };
    return {
      ...s,
      activeGoalCount: goalCountByStudent.get(s.id) ?? 0,
      lastLoggedAt: lastLoggedByStudent.get(s.id) ?? null,
      trend7: decideTrend(t.recent, t.prior),
      recent7Count: t.recent,
      prior7Count: t.prior,
    };
  });
}

export type CaseloadMetrics = {
  activeStudents: number;
  totalGoals: number;
  trendingUp: number;
  staleCount: number;
  staleThresholdDays: number;
};

const STALE_THRESHOLD_DAYS = 14;

export async function getCaseloadWithMetrics(): Promise<{
  rows: CaseloadRow[];
  metrics: CaseloadMetrics;
}> {
  const rows = await getCaseload();
  // Compute time-relative metrics here, at the data boundary, so the
  // server component stays pure (lint react-hooks/purity).
  const nowMs = Date.now();
  const staleCount = rows.filter((r) =>
    isStale(r.lastLoggedAt, STALE_THRESHOLD_DAYS, nowMs),
  ).length;
  return {
    rows,
    metrics: {
      activeStudents: rows.length,
      totalGoals: rows.reduce((sum, r) => sum + r.activeGoalCount, 0),
      trendingUp: rows.reduce(
        (sum, r) => sum + (r.trend7 === "up" ? 1 : 0),
        0,
      ),
      staleCount,
      staleThresholdDays: STALE_THRESHOLD_DAYS,
    },
  };
}
