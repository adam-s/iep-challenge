import Link from "next/link";
import { and, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goalMeasurements,
  goals,
  graphEdges,
  iepVersions,
  ieps,
  progressReportEntries,
  progressReports,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import {
  DisclosureCard,
  VitalsTrendStrip,
  type TrendStatus,
} from "@/components/primitives";

const ENTRY_LABEL: Record<string, string> = {
  met: "Met",
  continued: "Continued",
  modified: "Modified",
  discontinued: "Discontinued",
};

const ENTRY_TONE: Record<string, string> = {
  met: "text-status-ok-fg",
  continued: "text-status-info-fg",
  modified: "text-status-warning-fg",
  discontinued: "text-status-overdue-fg",
};

const DOMAIN_LABEL: Record<string, string> = {
  reading: "Reading",
  mathematics: "Math",
  written_expression: "Writing",
  speech_language: "Speech & language",
  occupational_therapy: "OT",
  physical_therapy: "PT",
  social_emotional: "Social-emotional",
  behavior: "Behavior",
};

export default async function FamilyProgressPage() {
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();
  const now = new Date();

  const childEdges = await db
    .select({ studentId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.subjectId, persona.personId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, now)),
      ),
    );
  const childIds = childEdges.map((e) => e.studentId);
  if (childIds.length === 0) {
    return (
      <div className="space-y-3">
        <h1 className="text-hero font-heading text-fg-default">Progress</h1>
        <p className="text-body text-fg-muted">
          We don&apos;t have any children linked to your account yet.
        </p>
      </div>
    );
  }

  const children = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .where(
      and(
        eq(students.tenantId, tenantId),
        inArray(students.id, childIds),
      ),
    );

  // Most recent delivered progress report per child.
  const reports = await db
    .select({
      id: progressReports.id,
      iepVersionId: progressReports.iepVersionId,
      windowStart: progressReports.windowStart,
      windowEnd: progressReports.windowEnd,
      status: progressReports.status,
      deliveredAt: progressReports.deliveredAt,
      narrative: progressReports.narrative,
      studentId: ieps.studentId,
    })
    .from(progressReports)
    .innerJoin(
      iepVersions,
      eq(iepVersions.id, progressReports.iepVersionId),
    )
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(progressReports.tenantId, tenantId),
        inArray(ieps.studentId, childIds),
        eq(progressReports.status, "delivered"),
      ),
    );

  // Group: latest delivered report per child.
  const latestByChild = new Map<string, (typeof reports)[number]>();
  for (const r of reports) {
    const existing = latestByChild.get(r.studentId);
    if (
      !existing ||
      (r.deliveredAt &&
        existing.deliveredAt &&
        r.deliveredAt > existing.deliveredAt)
    ) {
      latestByChild.set(r.studentId, r);
    }
  }

  const reportIds = [...latestByChild.values()].map((r) => r.id);
  const entries = reportIds.length
    ? await db
        .select()
        .from(progressReportEntries)
        .where(
          and(
            eq(progressReportEntries.tenantId, tenantId),
            inArray(progressReportEntries.progressReportId, reportIds),
          ),
        )
    : [];
  const entriesByReport = new Map<string, typeof entries>();
  for (const e of entries) {
    const arr = entriesByReport.get(e.progressReportId) ?? [];
    arr.push(e);
    entriesByReport.set(e.progressReportId, arr);
  }

  // Hydrate goals for the entries (so we can show domain + statement).
  const goalIds = entries.map((e) => e.goalId);
  const goalRows = goalIds.length
    ? await db
        .select({
          id: goals.id,
          domain: goals.domain,
          statement: goals.statement,
          target: goals.target,
        })
        .from(goals)
        .where(inArray(goals.id, goalIds))
    : [];
  const goalById = new Map(goalRows.map((g) => [g.id, g]));

  // Recent measurements per goal for the strip.
  const measurementRows = goalIds.length
    ? await db
        .select({
          goalId: goalMeasurements.goalId,
          capturedAt: goalMeasurements.capturedAt,
          value: goalMeasurements.value,
        })
        .from(goalMeasurements)
        .where(inArray(goalMeasurements.goalId, goalIds))
    : [];
  const measurementsByGoal = new Map<
    string,
    Array<{ capturedAt: string; value: string | null }>
  >();
  for (const m of measurementRows) {
    const arr = measurementsByGoal.get(m.goalId) ?? [];
    arr.push({ capturedAt: m.capturedAt.toISOString(), value: m.value });
    measurementsByGoal.set(m.goalId, arr);
  }
  for (const arr of measurementsByGoal.values()) {
    arr.sort(
      (a, b) =>
        new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime(),
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Progress
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          Your children&apos;s progress
        </h1>
        <p className="text-body text-fg-muted">
          Most recent progress report from the school, goal by goal.
        </p>
      </header>

      {children.map((child) => {
        const displayName = child.preferredName ?? child.legalName;
        const report = latestByChild.get(child.id);
        const reportEntries = report
          ? entriesByReport.get(report.id) ?? []
          : [];

        return (
          <section key={child.id} className="space-y-3">
            <header className="flex items-baseline justify-between">
              <h2 className="text-title font-heading text-fg-default">
                {displayName}
              </h2>
              {report?.deliveredAt ? (
                <span className="text-label text-fg-muted">
                  Sent{" "}
                  {report.deliveredAt.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              ) : null}
            </header>

            {!report ? (
              <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
                No progress reports have been delivered for {displayName} yet.
                The school sends one each quarter.
              </p>
            ) : reportEntries.length === 0 ? (
              <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
                A progress report was sent but no per-goal status was included.
              </p>
            ) : (
              <ul className="space-y-3">
                {reportEntries.map((e) => {
                  const goal = goalById.get(e.goalId);
                  const ms = (measurementsByGoal.get(e.goalId) ?? []).slice(-8);
                  const newest = ms[ms.length - 1]?.capturedAt;
                  const daysSince = newest
                    ? Math.floor(
                        (Date.now() - new Date(newest).getTime()) /
                          86_400_000,
                      )
                    : null;
                  const trendStatus: TrendStatus =
                    e.status === "met"
                      ? "ok"
                      : e.status === "modified"
                        ? "warning"
                        : e.status === "discontinued"
                          ? "overdue"
                          : "info";
                  return (
                    <li key={e.id}>
                      <DisclosureCard
                        audience="family"
                        headline={goal?.statement ?? "Goal"}
                        summary={
                          <div className="space-y-2">
                            <p className="flex items-baseline gap-3">
                              <span
                                className={`text-label font-medium ${ENTRY_TONE[e.status]}`}
                              >
                                {ENTRY_LABEL[e.status] ?? e.status}
                              </span>
                              <span className="text-label text-fg-muted">
                                {goal
                                  ? prettyDomain(goal.domain)
                                  : "Goal"}
                              </span>
                            </p>
                            <VitalsTrendStrip
                              points={ms}
                              target={goal?.target ?? null}
                              daysSinceLastCapture={daysSince}
                              status={trendStatus}
                            />
                          </div>
                        }
                        context={
                          e.narrative ? (
                            <p className="text-body text-fg-default">
                              {e.narrative}
                            </p>
                          ) : null
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            <p>
              <Link
                href={`/family/iep/${report?.iepVersionId ?? ""}`}
                className={
                  report
                    ? "text-label font-medium text-status-info-fg hover:underline"
                    : "pointer-events-none text-label text-fg-subtle"
                }
              >
                {report ? "Open the full IEP →" : ""}
              </Link>
            </p>
          </section>
        );
      })}
    </div>
  );
}

function prettyDomain(d: string): string {
  return (
    DOMAIN_LABEL[d] ??
    d.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}
