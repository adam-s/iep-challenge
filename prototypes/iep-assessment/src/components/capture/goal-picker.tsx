"use client";

import { cn } from "@/lib/utils";
import type { Goal } from "./types";

export function GoalPicker({
  goals,
  selectedId,
  onSelect,
  loading,
}: {
  goals: Goal[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading: boolean;
}) {
  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        2. Goal
      </h2>
      {loading ? (
        <div className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          Loading goals…
        </div>
      ) : goals.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          No active goals for this student.
        </div>
      ) : (
        <ul className="space-y-2">
          {goals.map((g) => {
            const active = g.id === selectedId;
            return (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => onSelect(g.id)}
                  className={cn(
                    "block w-full rounded-lg border px-3 py-2 text-left text-sm transition",
                    active
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    {g.domain} · {g.measurementType}
                  </div>
                  <div className="mt-0.5">{g.statement}</div>
                  {g.target ? (
                    <div className="mt-1 text-xs text-muted-foreground">
                      Target: {g.target}
                    </div>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
