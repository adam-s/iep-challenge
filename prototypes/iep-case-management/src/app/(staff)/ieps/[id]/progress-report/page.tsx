import { getActiveTenantId } from "@/db/queries/tenant";
import { buildProgressReportDraft } from "@/db/queries/progress";
import {
  getProgressReportByIepVersion,
  listEntriesForReport,
  type ProgressEntryStatus,
} from "@/db/queries/progress-reports";
import { DisclosureCard } from "@/components/primitives";
import { GoalStatusOverride } from "./GoalStatusOverride";
import { FinalizeButton } from "./FinalizeButton";
import { PrefillNarrativeButton } from "./PrefillNarrativeButton";
import { getActingPersona } from "@/lib/rights/persona";
import { listAuthorMeasurementsForGoals } from "@/db/queries/author-measurements";
import { buildPrefill } from "@/lib/progress/prefill";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { goals as goalsTable } from "@/db/schema";

type GoalStatus = "Met" | "Continued" | "Modified" | "Discontinued" | "—";

const SERVER_TO_UI: Record<ProgressEntryStatus, Exclude<GoalStatus, "—">> = {
  met: "Met",
  continued: "Continued",
  modified: "Modified",
  discontinued: "Discontinued",
};

export default async function ProgressReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const draft = await buildProgressReportDraft({
    tenantId,
    iepVersionId: id,
  });

  const report = await getProgressReportByIepVersion(tenantId, id);
  const entries = report
    ? await listEntriesForReport(tenantId, report.id)
    : [];
  const entryByGoal = new Map(entries.map((e) => [e.goalId, e]));
  const isDelivered =
    report?.status === "delivered" || report?.status === "finalized";

  // OBL-009 prefill — fetch the author's own measurements for each goal
  // and build a deterministic per-goal narrative. SPED + RSP + CM authors
  // see the same surface; gen-ed teachers don't typically author progress
  // notes (they mark delivered on /today), so the button is hidden.
  const persona = await getActingPersona();
  const canPrefill =
    persona.kind === "special_ed_teacher" ||
    persona.kind === "related_service_provider" ||
    persona.kind === "case_manager";
  const goalIds = draft.structured.goals.map((g) => g.goalId);
  const prefillByGoal = new Map<
    string,
    { narrative: string; baseline: string | null; target: string | null } | null
  >();
  if (canPrefill && goalIds.length > 0) {
    const goalRows =
      goalIds.length > 0
        ? await getDb()
            .select({
              id: goalsTable.id,
              baseline: goalsTable.baseline,
              target: goalsTable.target,
            })
            .from(goalsTable)
            .where(
              and(
                eq(goalsTable.tenantId, tenantId),
                inArray(goalsTable.id, goalIds),
              ),
            )
        : [];
    const goalMeta = new Map(goalRows.map((g) => [g.id, g]));
    const ms = await listAuthorMeasurementsForGoals({
      tenantId,
      authorPersonId: persona.personId,
      goalIds,
      windowStart: new Date(draft.windowStart),
      windowEnd: new Date(draft.windowEnd),
    });
    const msByGoal = new Map<string, typeof ms>();
    for (const m of ms) {
      const arr = msByGoal.get(m.goalId) ?? [];
      arr.push(m);
      msByGoal.set(m.goalId, arr);
    }
    for (const g of draft.structured.goals) {
      const meta = goalMeta.get(g.goalId);
      const measurements = msByGoal.get(g.goalId) ?? [];
      const result = buildPrefill({
        goalStatement: g.statement,
        baseline: meta?.baseline ?? null,
        target: meta?.target ?? null,
        measurements,
      });
      prefillByGoal.set(
        g.goalId,
        result
          ? {
              narrative: result.narrative,
              baseline: meta?.baseline ?? null,
              target: meta?.target ?? null,
            }
          : null,
      );
    }
  }

  return (
    <div className="mx-auto w-full max-w-[80rem] space-y-6 px-6 py-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Progress report · {formatRange(draft.windowStart, draft.windowEnd)}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {draft.studentName}&apos;s progress this quarter
        </h1>
        <p className="text-body text-fg-muted">
          Auto-drafted from {sumGoals(draft)} measurement{sumGoals(draft) === 1 ? "" : "s"} captured
          this window. Review each goal&apos;s status and edit narrative before
          delivering to family.
        </p>
      </header>

      <section aria-label="Goals" className="space-y-3">
        <h2 className="text-title font-heading text-fg-default">By goal</h2>
        {draft.structured.goals.length === 0 ? (
          <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-label text-fg-muted">
            No goals on this version.
          </p>
        ) : (
          draft.structured.goals.map((g) => {
            const persisted = entryByGoal.get(g.goalId);
            const status: GoalStatus = persisted
              ? SERVER_TO_UI[persisted.status]
              : inferStatus(g);
            return (
              <DisclosureCard
                key={g.goalId}
                audience="staff"
                headline={g.statement}
                summary={
                  <div className="flex flex-wrap items-baseline gap-3">
                    <GoalStatusOverride
                      iepVersionId={id}
                      goalId={g.goalId}
                      initialStatus={status}
                      windowStart={draft.windowStart}
                      windowEnd={draft.windowEnd}
                      readOnly={isDelivered}
                    />
                    <span className="text-label text-fg-muted">
                      {prettyDomain(g.domain)}
                    </span>
                    <span className="font-numeric text-label text-fg-muted">
                      {g.measurementCount} measurement{g.measurementCount === 1 ? "" : "s"}
                      {g.latestRubric ? ` · latest: ${g.latestRubric}` : ""}
                    </span>
                  </div>
                }
                context={
                  <>
                    {canPrefill && !isDelivered ? (
                      <div className="mb-3">
                        <PrefillNarrativeButton
                          iepVersionId={id}
                          goalId={g.goalId}
                          windowStart={draft.windowStart}
                          windowEnd={draft.windowEnd}
                          prefilledNarrative={
                            prefillByGoal.get(g.goalId)?.narrative ?? null
                          }
                          alreadySaved={!!persisted?.narrative}
                        />
                      </div>
                    ) : null}
                    {Object.keys(g.rubricBreakdown).length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-label text-fg-muted">
                        Rubric distribution this window:
                      </p>
                      <ul className="space-y-1">
                        {Object.entries(g.rubricBreakdown)
                          .sort((a, b) => b[1] - a[1])
                          .map(([rubric, count]) => (
                            <li
                              key={rubric}
                              className="flex items-baseline gap-2 text-label"
                            >
                              <span className="font-numeric text-fg-default">
                                {count}
                              </span>
                              <span className="text-fg-muted">×</span>
                              <span className="text-fg-default">{rubric}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-label text-fg-muted">
                      No structured rubric data this window.
                    </p>
                  )}
                  </>
                }
              />
            );
          })
        )}
      </section>

      <section aria-label="Services" className="space-y-3">
        <h2 className="text-title font-heading text-fg-default">Services</h2>
        {draft.structured.services.length === 0 ? (
          <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-label text-fg-muted">
            No services on this version.
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
            {draft.structured.services.map((s) => {
              const ratio =
                s.planned && s.planned > 0 ? s.delivered / s.planned : null;
              const tone =
                ratio == null
                  ? "text-fg-muted"
                  : ratio >= 0.85
                    ? "text-status-ok-fg"
                    : ratio >= 0.6
                      ? "text-status-warning-fg"
                      : "text-status-overdue-fg";
              return (
                <div
                  key={s.serviceId}
                  className="flex items-baseline gap-3 border-b border-border-hairline px-4 py-3 last:border-b-0"
                >
                  <span className="text-body font-medium text-fg-default">
                    {prettyService(s.serviceType)}
                  </span>
                  <span className={`font-numeric text-label font-medium ${tone}`}>
                    {s.delivered}
                    {s.planned ? ` / ${s.planned}` : ""} min
                  </span>
                  {s.missed > 0 ? (
                    <span className="font-numeric text-label text-status-warning-fg">
                      {s.missed} missed
                    </span>
                  ) : null}
                  {ratio != null ? (
                    <span className={`ml-auto font-numeric text-label ${tone}`}>
                      {Math.round(ratio * 100)}% delivered
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-label="Generated narrative" className="space-y-3">
        <h2 className="text-title font-heading text-fg-default">
          Drafted narrative
        </h2>
        <p className="text-label text-fg-subtle">
          Generated deterministically from the data above. Edit before sending.
        </p>
        <article className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-5">
          {draft.text.split(/\n\n+/).map((para, i) => (
            <p key={i} className="text-body text-fg-default">
              {para}
            </p>
          ))}
        </article>
      </section>

      {isDelivered ? (
        <section className="rounded-lg border border-status-ok-border bg-status-ok-surface px-4 py-3">
          <p className="text-label font-medium text-status-ok-fg">
            Delivered to family
            {report?.deliveredAt
              ? ` · ${new Date(report.deliveredAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
              : ""}
          </p>
        </section>
      ) : (
        <FinalizeButton
          iepVersionId={id}
          studentId={draft.studentId}
          windowStart={draft.windowStart}
          windowEnd={draft.windowEnd}
          decidedCount={entries.length}
          totalGoals={draft.structured.goals.length}
        />
      )}
    </div>
  );
}

function inferStatus(g: {
  measurementCount: number;
  rubricBreakdown: Record<string, number>;
}): GoalStatus {
  if (g.measurementCount === 0) return "—";
  // Heuristic: any "met" rubric → Met; otherwise Continued. Modified /
  // Discontinued require explicit teacher input — left for the next iteration.
  const lower = Object.fromEntries(
    Object.entries(g.rubricBreakdown).map(([k, v]) => [k.toLowerCase(), v]),
  );
  if (lower["met"] && lower["met"] >= g.measurementCount * 0.5) return "Met";
  return "Continued";
}

function sumGoals(draft: { structured: { goals: Array<{ measurementCount: number }> } }) {
  return draft.structured.goals.reduce(
    (sum, g) => sum + g.measurementCount,
    0,
  );
}

function formatRange(startIso: string, endIso: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  return `${fmt(startIso)} – ${fmt(endIso)}`;
}

const DOMAIN_LABEL: Record<string, string> = {
  reading: "Reading",
  mathematics: "Mathematics",
  written_expression: "Written expression",
  speech_language: "Speech & language",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  social_emotional: "Social-emotional",
  behavior: "Behavior",
};

function prettyDomain(d: string): string {
  return (
    DOMAIN_LABEL[d] ??
    d.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

const SERVICE_LABEL: Record<string, string> = {
  speech_therapy: "Speech therapy",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  counseling: "Counseling",
  resource: "Resource room",
  inclusion_support: "Inclusion support",
};

function prettyService(s: string): string {
  return (
    SERVICE_LABEL[s] ??
    s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}
