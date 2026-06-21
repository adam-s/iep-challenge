"use client";

// InfoPanel — the right column of the dev panel. Surfaces contextual
// definitions for whatever the user is currently focused on in the capture
// column. Reads exclusively from src/lib/definitions.ts (single source of
// truth).

import { useState } from "react";
import {
  ABC_FIELD_DEFINITIONS,
  APP_OVERVIEW,
  type Citation,
  GOAL_FOUR_COMPONENTS,
  HIERARCHY_OF_CUEING_LEVELS,
  INTERVAL_METHOD_DEFINITIONS,
  MEASUREMENT_TYPE_DEFINITIONS,
  PROMPT_LEVEL_DEFINITIONS,
} from "@/lib/definitions";
import type { CaptureStep } from "@/components/capture/capture-reducer";
import type { Goal } from "@/components/capture/types";
import type { TexasFormFilter } from "@/components/capture/texas-form-picker";
import type { MeasurementType, PromptLevel } from "@/lib/measurement";
import { cn } from "@/lib/utils";

export function InfoPanel({
  step,
  selectedGoal,
  selectedPromptLevel,
  texasFilter,
  effectiveMeasurementType,
  effectiveMeasurementSource,
}: {
  step: CaptureStep;
  selectedGoal: Goal | null;
  selectedPromptLevel: PromptLevel;
  texasFilter: TexasFormFilter;
  // Precomputed by useCaptureView. Most-recent click wins — filter
  // overrides selected goal when the user just touched a Texas-form tile.
  effectiveMeasurementType: MeasurementType | null;
  // Which signal produced effectiveMeasurementType, so the lead text below
  // matches the highlight ("the selected goal uses …" vs
  // "currently filtered to …").
  effectiveMeasurementSource: "goal" | "filter" | null;
}) {
  return (
    <section className="flex flex-col gap-4">
      <header className="rounded-lg border border-border bg-card px-3 py-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Contextual reference
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Updates with whatever you&apos;re focused on in the capture column.
        </p>
      </header>
      {step === "prompt" || step === "result" ? (
        <PromptLevelInfo selected={selectedPromptLevel} />
      ) : null}
      {effectiveMeasurementType ? (
        <MeasurementTypeInfo
          measurementType={effectiveMeasurementType}
          source={effectiveMeasurementSource ?? "goal"}
        />
      ) : null}
      {step === "goal" ? <GoalAnatomyInfo goal={selectedGoal} /> : null}
      {selectedGoal?.domain === "behavior" ? <AbcInfo /> : null}
      {step === "student" && !selectedGoal && texasFilter.kind === "all" ? (
        <AppOverview />
      ) : null}
    </section>
  );
}

// --- prompt-level info ---

function PromptLevelInfo({ selected }: { selected: PromptLevel }) {
  return (
    <Card title="Prompt level — Texas Task Analysis Support Code">
      <p className="px-3 pb-2 text-xs text-muted-foreground">
        Texas codifies a 5-letter Support Code on the Task Analysis form.
        Currently selected:{" "}
        <span className="font-semibold text-foreground">
          {PROMPT_LEVEL_DEFINITIONS[selected].term}
        </span>
        .
      </p>
      <ul className="divide-y divide-border">
        {(Object.keys(PROMPT_LEVEL_DEFINITIONS) as PromptLevel[]).map(
          (level) => {
            const def = PROMPT_LEVEL_DEFINITIONS[level];
            const active = level === selected;
            return (
              <li
                key={level}
                className={cn(
                  "border-l-2 px-3 py-2",
                  active ? "border-primary bg-primary/5" : "border-transparent",
                )}
              >
                <div className="text-sm font-medium">{def.term}</div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {def.short}
                </p>
              </li>
            );
          },
        )}
      </ul>
      <CitationLine citation={PROMPT_LEVEL_DEFINITIONS.independent.citation} />
      <HierarchyDisclosure />
    </Card>
  );
}

function HierarchyDisclosure() {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
      >
        <span>
          More: Texas Hierarchy of Cueing and Prompting
        </span>
        <span className="font-mono">{open ? "−" : "+"}</span>
      </button>
      {open ? (
        <ul className="divide-y divide-border">
          {HIERARCHY_OF_CUEING_LEVELS.map((def) => (
            <li key={def.term} className="px-3 py-2">
              <div className="text-sm font-medium">{def.term}</div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {def.short}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {open ? (
        <CitationLine citation={HIERARCHY_OF_CUEING_LEVELS[0].citation} />
      ) : null}
    </div>
  );
}

// --- measurement-type info ---
//
// Lists every Texas SPED Support data-collection form (one per measurement
// type) with the currently-focused form highlighted. Mirrors PromptLevelInfo
// — the user gets the full reference inventory, not just the active item,
// so the picker stays minimal and discovery happens here.

function MeasurementTypeInfo({
  measurementType,
  source,
}: {
  measurementType: keyof typeof MEASUREMENT_TYPE_DEFINITIONS;
  source: "goal" | "filter";
}) {
  // Texas publishes FIVE forms; our enum has 7 measurement types because
  // some forms cover two enum values:
  //   - Trial-by-Trial Recording  → covers `trial` (raw +/-) AND `percent` (aggregated)
  //   - Frequency Recording        → covers `frequency` AND `rate` (rate is
  //     computed from the Frequency form's count + Length of Observation
  //     field; Texas does not publish a separate Rate form)
  // The Texas Form picker collapses these correctly (5 cards). The InfoPanel
  // must match — listing `trial` and `rate` as peer entries was misleading.
  //
  // Row titles use the verbatim Texas FORM NAME (FORM_NAMES below), not the
  // measurement-type term, so the user reads "Frequency Recording" rather
  // than the enum-display label.
  const formForType = formForMeasurementType(measurementType);
  const isDerivedAlias =
    measurementType === "trial" || measurementType === "rate";
  const aliasNote = isDerivedAlias ? aliasNoteFor(measurementType) : null;

  const heading =
    source === "filter"
      ? "Texas form filter — Texas SPED Support data-collection forms"
      : "Measurement type — Texas SPED Support data-collection forms";
  const activeFormName = FORM_NAMES[formForType];
  // Lead text always names just the form. When the goal's measurement type
  // is a derived alias (trial / rate), the highlighted row's aliasNote box
  // does the explaining — keeps the lead from awkwardly double-naming
  // ("Trial-by-Trial captured on the Trial-by-Trial Recording form").
  const lead =
    source === "filter"
      ? `Texas SPED Support publishes 5 mutually exclusive forms. Currently filtered to: ${activeFormName}.`
      : `The selected goal uses ${activeFormName}. The full Texas form library is below for reference.`;

  return (
    <Card title={heading}>
      <p className="px-3 pb-2 text-xs text-muted-foreground">{lead}</p>
      <ul className="divide-y divide-border">
        {FORMS_IN_ORDER.map((t) => {
          const def = MEASUREMENT_TYPE_DEFINITIONS[t];
          const active = t === formForType;
          return (
            <li
              key={t}
              className={cn(
                "border-l-2 px-3 py-2",
                active ? "border-primary bg-primary/5" : "border-transparent",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-medium">{FORM_NAMES[t]}</div>
                <a
                  href={def.citation.url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-[0.65rem] uppercase tracking-wide text-muted-foreground underline decoration-dotted underline-offset-2 hover:text-foreground"
                  title={`${def.citation.source} (${def.citation.year})`}
                >
                  PDF →
                </a>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{def.short}</p>
              {active ? (
                <p className="mt-1 text-xs italic text-muted-foreground">
                  {def.long}
                </p>
              ) : null}
              {active && aliasNote ? (
                <p className="mt-1 rounded bg-muted/60 px-2 py-1 text-[0.7rem] text-muted-foreground">
                  {aliasNote}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      {formForType === "interval" ? <IntervalMethodsDisclosure /> : null}
      <CitationLine
        citation={{
          source: "Texas SPED Support — Data Collection Library",
          url: "https://spedsupport.tea.texas.gov/resource-library/show-me/data-collection",
          year: "Feb 2025",
        }}
      />
    </Card>
  );
}

// Verbatim Texas form names. Two enum values can map to the same form
// (trial+percent → Trial-by-Trial Recording; frequency+rate → Frequency
// Recording). The list rendered in MeasurementTypeInfo collapses to the
// 5 distinct forms via FORMS_IN_ORDER below.
const FORM_NAMES: Record<MeasurementType, string> = {
  trial: "Trial-by-Trial Recording",
  percent: "Trial-by-Trial Recording",
  frequency: "Frequency Recording",
  rate: "Frequency Recording",
  duration: "Duration Recording",
  interval: "Interval Recording (MTS / WI / PI)",
  rubric: "Sample Grading Rubric / Task Analysis",
};

const FORMS_IN_ORDER: MeasurementType[] = [
  "percent", // Trial-by-Trial Recording
  "frequency", // Frequency Recording
  "duration", // Duration Recording
  "interval", // Interval Recording (MTS / WI / PI)
  "rubric", // Sample Grading Rubric / Task Analysis
];

// Resolve a measurement type to the Texas form that covers it. Single
// source of truth so the InfoPanel can't disagree with the picker.
function formForMeasurementType(t: MeasurementType): MeasurementType {
  switch (t) {
    case "trial":
    case "percent":
      return "percent";
    case "frequency":
    case "rate":
      return "frequency";
    default:
      return t;
  }
}

function aliasNoteFor(t: MeasurementType): string {
  switch (t) {
    case "trial":
      return "Texas's Trial-by-Trial Recording form covers both raw trials (+/−) and the derived percent — same printed form, two ways to read it.";
    case "rate":
      return "Texas does not publish a separate Rate form. Rate is computed from the Frequency form's count + Length of Observation field.";
    default:
      return "";
  }
}

// Collapsed by default — interval recording has three sub-modes (MTS / WI /
// PI) that only matter when the user is actually on an interval form.
function IntervalMethodsDisclosure() {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
      >
        <span>More: Interval recording sub-modes (MTS / WI / PI)</span>
        <span className="font-mono">{open ? "−" : "+"}</span>
      </button>
      {open ? (
        <ul className="divide-y divide-border">
          {(
            Object.keys(INTERVAL_METHOD_DEFINITIONS) as Array<
              keyof typeof INTERVAL_METHOD_DEFINITIONS
            >
          ).map((m) => {
            const md = INTERVAL_METHOD_DEFINITIONS[m];
            return (
              <li key={m} className="px-3 py-2">
                <div className="text-sm font-medium">{md.term}</div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {md.short}
                </p>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

// --- goal anatomy ---

function GoalAnatomyInfo({ goal }: { goal: Goal | null }) {
  return (
    <Card title="Goal anatomy — Texas's four critical components">
      <ul className="divide-y divide-border">
        {GOAL_FOUR_COMPONENTS.map((def) => (
          <li key={def.term} className="px-3 py-2">
            <div className="text-sm font-medium">{def.term}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {def.short}
            </p>
          </li>
        ))}
      </ul>
      {goal?.target ? (
        <div className="border-t border-border bg-muted/40 px-3 py-2 text-xs">
          <span className="font-semibold">This goal&apos;s target:</span>{" "}
          {goal.target}
        </div>
      ) : null}
      <CitationLine citation={GOAL_FOUR_COMPONENTS[0].citation} />
    </Card>
  );
}

// --- ABC info (when behavior-domain) ---

function AbcInfo() {
  return (
    <Card title="A-B-C Recording — Texas's five columns">
      <ul className="divide-y divide-border">
        {(["antecedent", "behavior", "consequence", "effect"] as const).map(
          (k) => {
            const def = ABC_FIELD_DEFINITIONS[k];
            return (
              <li key={k} className="px-3 py-2">
                <div className="text-sm font-medium">{def.term}</div>
                <p className="mt-0.5 text-xs italic text-muted-foreground">
                  {def.short}
                </p>
              </li>
            );
          },
        )}
      </ul>
      <CitationLine citation={ABC_FIELD_DEFINITIONS.effect.citation} />
    </Card>
  );
}

// --- about ---

function AppOverview() {
  return (
    <Card title={APP_OVERVIEW.term}>
      <p className="px-3 py-2 text-sm text-muted-foreground">
        {APP_OVERVIEW.long}
      </p>
      <CitationLine citation={APP_OVERVIEW.citation} />
    </Card>
  );
}

// --- shared visual primitives ---

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <article className="overflow-hidden rounded-lg border border-border bg-card">
      <header className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </header>
      {children}
    </article>
  );
}

function CitationLine({ citation }: { citation: Citation }) {
  return (
    <footer className="border-t border-border px-3 py-1.5 text-[0.7rem] text-muted-foreground">
      Source:{" "}
      <a
        href={citation.url}
        target="_blank"
        rel="noreferrer"
        className="underline decoration-dotted underline-offset-2 hover:text-foreground"
      >
        {citation.source}
      </a>{" "}
      ({citation.year})
    </footer>
  );
}

