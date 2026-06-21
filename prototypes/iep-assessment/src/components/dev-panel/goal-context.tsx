"use client";

import type { Goal } from "@/components/capture/types";

export function GoalContext({ goal }: { goal: Goal | null }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Selected goal
      </header>
      {goal ? (
        <dl className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-1 p-3 text-xs">
          <dt className="text-muted-foreground">Statement</dt>
          <dd>{goal.statement}</dd>
          <dt className="text-muted-foreground">Domain</dt>
          <dd>{goal.domain}</dd>
          <dt className="text-muted-foreground">Measurement</dt>
          <dd>{goal.measurementType}</dd>
          <dt className="text-muted-foreground">Criterion</dt>
          <dd>
            {goal.criterionValue ?? "—"} {goal.criterionUnit ?? ""}
          </dd>
          <dt className="text-muted-foreground">Target</dt>
          <dd>{goal.target ?? "—"}</dd>
          <dt className="text-muted-foreground">Baseline</dt>
          <dd>{goal.baseline ?? "—"}</dd>
          <dt className="text-muted-foreground">Cadence</dt>
          <dd>{goal.reportingCadence ?? "—"}</dd>
        </dl>
      ) : (
        <div className="px-3 py-4 text-xs text-muted-foreground">
          No goal selected.
        </div>
      )}
    </section>
  );
}
