/**
 * Goal-data freshness query — drives the special-ed-teacher branch on `/`.
 *
 * Surfaces every active goal in the persona's scope with its most recent
 * measurement age. The sped-teacher persona uses this to triage which
 * students need data captured today and which goals are trending flat
 * (an [OBL-024] interim-revision trigger).
 *
 * Anchored on:
 *   • [OBL-009] progress reporting at least as often as report cards
 *     (34 CFR §300.320(a)(3)(ii))
 *   • [OBL-024] interim IEP revision when lack of progress is established
 *     (34 CFR §300.324(b)(1))
 *   • [OBL-068] Endrew F. progress-appropriate standard
 */

import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goalMeasurements,
  goals,
  iepVersions,
  ieps,
  students,
} from "@/db/schema";
import { deriveVisibility } from "@/lib/rights/derive";
import { getTenantStoredEdges } from "@/db/queries/edges";
import type { ActingPersona } from "@/types/graph";

export interface GoalFreshnessRow {
  goalId: string;
  studentId: string;
  studentName: string;
  studentPreferredName: string | null;
  iepVersionId: string;
  domain: string;
  statement: string;
  target: string | null;
  measurementMethod: string | null;
  reportingCadence: string | null;
  lastCapturedAt: string | null;
  lastValue: string | null;
  daysSinceLastCapture: number | null;
  /**
   * `overdue`  — no measurement on record or > 21 days old
   * `warning`  — last measurement 7–21 days ago
   * `ok`       — last measurement within the past 7 days
   */
  band: "overdue" | "warning" | "ok";
}

export async function listGoalFreshness(
  tenantId: string,
  persona: ActingPersona,
): Promise<GoalFreshnessRow[]> {
  const db = getDb();

  // Resolve which students this persona may see. For sped_teacher, scope is
  // derived from CASE_MANAGES + PROVIDES_SERVICE_TO + TEACHES edges.
  const edges = await getTenantStoredEdges(tenantId);
  const scope = deriveVisibility(persona, edges);
  const studentIds = [...scope.studentIds];
  if (studentIds.length === 0) return [];

  // Active IEP versions for these students.
  const activeIeps = await db
    .select({
      iepVersionId: iepVersions.id,
      studentId: ieps.studentId,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        inArray(ieps.studentId, studentIds),
        eq(iepVersions.approvalState, "effective"),
        isNull(iepVersions.supersededAt),
      ),
    );
  if (activeIeps.length === 0) return [];

  const iepVersionIds = activeIeps.map((r) => r.iepVersionId);
  const studentByIep = new Map<string, string>(
    activeIeps.map((r) => [r.iepVersionId, r.studentId]),
  );

  const goalRows = await db
    .select({
      id: goals.id,
      iepVersionId: goals.iepVersionId,
      domain: goals.domain,
      statement: goals.statement,
      target: goals.target,
      measurementMethod: goals.measurementMethod,
      reportingCadence: goals.reportingCadence,
    })
    .from(goals)
    .where(
      and(
        eq(goals.tenantId, tenantId),
        inArray(goals.iepVersionId, iepVersionIds),
      ),
    );
  if (goalRows.length === 0) return [];

  const goalIds = goalRows.map((g) => g.id);

  // Most recent measurement per goal.
  const measurements = await db
    .select({
      goalId: goalMeasurements.goalId,
      capturedAt: goalMeasurements.capturedAt,
      value: goalMeasurements.value,
    })
    .from(goalMeasurements)
    .where(
      and(
        eq(goalMeasurements.tenantId, tenantId),
        inArray(goalMeasurements.goalId, goalIds),
      ),
    )
    .orderBy(desc(goalMeasurements.capturedAt));

  // Latest first wins because of orderBy; bucket by goal id.
  const latestByGoal = new Map<string, { capturedAt: Date; value: string | null }>();
  for (const m of measurements) {
    if (!latestByGoal.has(m.goalId)) {
      latestByGoal.set(m.goalId, { capturedAt: m.capturedAt, value: m.value });
    }
  }

  const studentRows = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .where(
      and(eq(students.tenantId, tenantId), inArray(students.id, studentIds)),
    );
  const studentById = new Map(studentRows.map((s) => [s.id, s]));

  const now = Date.now();
  return goalRows
    .map<GoalFreshnessRow>((g) => {
      const studentId = studentByIep.get(g.iepVersionId)!;
      const student = studentById.get(studentId);
      const latest = latestByGoal.get(g.id) ?? null;
      const daysSince = latest
        ? Math.floor((now - latest.capturedAt.getTime()) / 86_400_000)
        : null;
      const band: GoalFreshnessRow["band"] =
        daysSince === null || daysSince > 21
          ? "overdue"
          : daysSince > 7
            ? "warning"
            : "ok";
      return {
        goalId: g.id,
        studentId,
        studentName: student?.legalName ?? "(unknown)",
        studentPreferredName: student?.preferredName ?? null,
        iepVersionId: g.iepVersionId,
        domain: g.domain,
        statement: g.statement,
        target: g.target,
        measurementMethod: g.measurementMethod,
        reportingCadence: g.reportingCadence,
        lastCapturedAt: latest ? latest.capturedAt.toISOString() : null,
        lastValue: latest?.value ?? null,
        daysSinceLastCapture: daysSince,
        band,
      };
    })
    .sort((a, b) => {
      // Worst-first ordering: overdue → warning → ok; within band, older first.
      const order = { overdue: 0, warning: 1, ok: 2 };
      if (order[a.band] !== order[b.band]) return order[a.band] - order[b.band];
      return (b.daysSinceLastCapture ?? 0) - (a.daysSinceLastCapture ?? 0);
    });
}
