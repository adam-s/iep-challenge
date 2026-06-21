"use client";

// Five-card chooser at the top of the capture flow. Each card represents
// one of Texas's published Feb 2025 data-collection forms — selecting a
// card narrows the goal list to goals whose measurementType matches that
// form. The cards are mutually exclusive (a goal has exactly one
// measurementType).
//
// ABC is intentionally NOT a card here even though Texas publishes a
// six-form library. ABC is an orthogonal recording shape that rides on top
// of behavior-domain goals regardless of measurementType — listing it as a
// peer card makes ABC and (e.g.) Interval show the same row when a goal
// happens to be both. ABC capture is surfaced separately via the bottom-
// sheet drawer that auto-appears for behavior-domain goals.
//
// Card text is the verbatim Texas form name + the verbatim purpose
// statement extracted from each form's PDF header. Both come from
// src/lib/definitions.ts (single source of truth).

import * as React from "react";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { MEASUREMENT_TYPE_DEFINITIONS } from "@/lib/definitions";
import { cn } from "@/lib/utils";
import type { Goal } from "./types";
import type { MeasurementType } from "@/lib/measurement";

export type TexasFormFilter =
  | { kind: "all" }
  | { kind: "measurement"; measurementType: MeasurementType };

type Card = {
  id: string;
  title: string;
  short: string;
  matches: (g: Goal) => boolean;
  filter: TexasFormFilter;
};

const CARDS: Card[] = [
  {
    id: "trial",
    title: "Trial-by-Trial",
    short: MEASUREMENT_TYPE_DEFINITIONS.trial.short,
    matches: (g) =>
      g.measurementType === "trial" || g.measurementType === "percent",
    filter: { kind: "measurement", measurementType: "trial" },
  },
  {
    id: "frequency",
    title: "Frequency",
    short: MEASUREMENT_TYPE_DEFINITIONS.frequency.short,
    matches: (g) =>
      g.measurementType === "frequency" || g.measurementType === "rate",
    filter: { kind: "measurement", measurementType: "frequency" },
  },
  {
    id: "duration",
    title: "Duration",
    short: MEASUREMENT_TYPE_DEFINITIONS.duration.short,
    matches: (g) => g.measurementType === "duration",
    filter: { kind: "measurement", measurementType: "duration" },
  },
  {
    id: "interval",
    title: "Interval (MTS / WI / PI)",
    short: MEASUREMENT_TYPE_DEFINITIONS.interval.short,
    matches: (g) => g.measurementType === "interval",
    filter: { kind: "measurement", measurementType: "interval" },
  },
  {
    id: "task_analysis",
    title: "Task Analysis",
    short: MEASUREMENT_TYPE_DEFINITIONS.rubric.short,
    matches: (g) => g.measurementType === "rubric",
    filter: { kind: "measurement", measurementType: "rubric" },
  },
];

export function applyTexasFormFilter(
  goals: Goal[],
  filter: TexasFormFilter,
): Goal[] {
  if (filter.kind === "all") return goals;
  const card = CARDS.find((c) => sameFilter(c.filter, filter));
  return card ? goals.filter(card.matches) : goals;
}

function sameFilter(a: TexasFormFilter, b: TexasFormFilter): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "measurement" && b.kind === "measurement") {
    return a.measurementType === b.measurementType;
  }
  return true;
}

export function TexasFormPicker({
  goals,
  filter,
  onChange,
}: {
  goals: Goal[];
  filter: TexasFormFilter;
  onChange: (next: TexasFormFilter) => void;
}) {
  // Default-collapsed: this is a secondary affordance (filter goals by
  // Texas form) and most of the time the teacher doesn't need to touch
  // it. Auto-expand if a filter is active so the user can see what's
  // applied at a glance.
  const [open, setOpen] = React.useState(filter.kind !== "all");
  const activeCard =
    filter.kind === "measurement"
      ? CARDS.find((c) => sameFilter(c.filter, filter))
      : null;

  return (
    <section data-section="texas-form-picker">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg border border-transparent px-2 py-1.5",
            "hover:border-border hover:bg-muted/40",
          )}
        >
          <CollapsibleTrigger className="group flex flex-1 min-w-0 items-center gap-2 text-left">
            <div className="min-w-0 flex-1">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Filter goals by Texas form
              </h2>
              <p className="text-[0.65rem] text-muted-foreground">
                {activeCard
                  ? `Filtering: ${activeCard.title}`
                  : "Optional. Hide goals that don't match the form you're recording."}
              </p>
            </div>
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
              aria-hidden
            />
          </CollapsibleTrigger>
          {activeCard ? (
            // Stay clickable when the picker is collapsed — the user
            // can clear an active filter without re-expanding the panel.
            <button
              type="button"
              onClick={() => onChange({ kind: "all" })}
              className="shrink-0 text-[0.65rem] uppercase tracking-wide text-muted-foreground hover:text-foreground"
            >
              Show all
            </button>
          ) : null}
        </div>
        <CollapsibleContent>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {CARDS.map((c) => {
              const active = sameFilter(c.filter, filter);
              const matchCount = goals.filter(c.matches).length;
              const empty = matchCount === 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChange(active ? { kind: "all" } : c.filter)}
                  title={c.short}
                  className={cn(
                    "rounded-lg border px-2 py-2 text-left text-xs transition",
                    active
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card hover:bg-muted",
                    empty && !active ? "opacity-50" : "",
                  )}
                >
                  <div className="font-medium">{c.title}</div>
                  <div className="mt-0.5 text-[0.65rem] text-muted-foreground">
                    {matchCount} {matchCount === 1 ? "goal" : "goals"}
                  </div>
                </button>
              );
            })}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
