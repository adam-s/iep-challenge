"use client";

// Goal builder — Combobox-per-slot edition.
//
//   ┌─────────────────────────────────────────────────────┐
//   │ Edit goal · Maya R.                       [Save]    │
//   ├─────────────────────────────────┬───────────────────┤
//   │ Domain    [academic][behavior]…  │ COMPOSED PREVIEW  │
//   │ Measure   [trial][percent]…      │ "By the end of…"  │
//   │                                  │                   │
//   │ Timeframe  ┌─────────────────┐   │ HEADLINE          │
//   │            │ By the end of…  │   │ ┌───────────────┐ │
//   │            └─────────────────┘   │ │ (derived)     │ │
//   │            ╴Within 9 weeks╴ …    │ └───────────────┘ │
//   │ Conditions ┌─────────────────┐   │                   │
//   │            │ given a 4th-gr… │   │ GUIDANCE          │
//   │            └─────────────────┘   │ (focused slot)    │
//   │ Behavior   ┌─────────────────┐   │                   │
//   │ Criterion  ┌─────────────────┐   │                   │
//   └─────────────────────────────────┴───────────────────┘
//
// Each slot is a single free-text <Input> backed by a row of
// suggestion chips below. Click a chip → replaces the Input value
// (the user can edit afterward). Type freely → that's the saved value.
//
// Why single-input across all four slots, per Texas SPED Support Q&A
// IEP Measurable Annual Goals (Feb 2025):
//
//   - Timeframe: a goal has one deadline. One value per slot.
//   - Conditions: stacks linguistically (setting + materials + support
//     level), but Texas writes it as a single prose sentence — the
//     four examples in the Q&A doc all read as one joined clause. A
//     free-text Input matches the Texas authoring rhythm and side-
//     steps the "during structured routine" vs "during unstructured
//     times" mutual-exclusivity problem that a chip-multi-select would
//     introduce.
//   - Observable behavior: Texas is firm — one verb-led action per
//     goal. A student who needs decoding AND main-idea identification
//     gets two goals, not one. Combining unrelated behaviors makes
//     the goal unmeasurable because the criterion no longer applies
//     uniformly.
//   - Criterion: one performance threshold per goal, gated by the
//     measurement type.
//
// No drag-and-drop. The previous DnD implementation didn't earn its
// weight: each palette phrase has a single valid drop target (its
// hard-coded slot), most slots are mutually-exclusive within (you don't
// stack timeframes), and DnD broke keyboard a11y on cross-context
// drags. Combobox is keyboard-accessible by default, mobile-friendly,
// and consistent with the existing EligibilityPicker / GradePicker.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { GuidancePanel } from "@/components/dashboard/guidance-panel";
import { TexasQAPreview } from "@/components/dashboard/texas-qa-preview";
import { TexasFormDownload } from "@/components/exports/texas-form-download";
import { composedFallback } from "@/lib/goal-statement";
import {
  paletteFor,
  type GoalDomain,
  type MeasurementType,
  type PaletteSlot,
} from "@/lib/phrase-palette";
import { cn } from "@/lib/utils";

const SLOT_LABELS: Record<PaletteSlot, string> = {
  timeframe: "Timeframe",
  conditions: "Conditions",
  observable_behavior: "Observable behavior",
  criterion: "Criterion",
};

const SLOT_PLACEHOLDERS: Record<PaletteSlot, string> = {
  timeframe: "By the end of the IEP year…",
  conditions: "given a grade-level text…",
  observable_behavior: "identify the named letter…",
  criterion: "with 80% accuracy across 4 of 5 trials…",
};

const SLOT_GUIDANCE: Record<PaletteSlot, string> = {
  timeframe: "goal.timeframe",
  conditions: "goal.conditions",
  observable_behavior: "goal.observable_behavior",
  criterion: "goal.criterion",
};

const DOMAIN_OPTIONS: GoalDomain[] = [
  "academic",
  "behavior",
  "communication",
  "motor",
  "sel",
  "adaptive",
  "transition",
];

const MEASUREMENT_OPTIONS: MeasurementType[] = [
  "trial",
  "percent",
  "frequency",
  "duration",
  "rate",
  "rubric",
  "interval",
];

const SLOTS: PaletteSlot[] = [
  "timeframe",
  "conditions",
  "observable_behavior",
  "criterion",
];

type BuilderState = {
  studentId: string;
  goalId: string | null;
  domain: GoalDomain;
  measurementType: MeasurementType;
  slots: Record<PaletteSlot, string>;
  statement: string;
};

export type GoalBuilderProps = {
  studentId: string;
  studentDisplayName: string;
  initial?: {
    goalId: string;
    domain: GoalDomain;
    measurementType: MeasurementType;
    statement: string;
    timeframe: string | null;
    conditions: string | null;
    observableBehavior: string | null;
    criterion: string | null;
  };
};

function emptyState(props: GoalBuilderProps): BuilderState {
  if (props.initial) {
    const { initial } = props;
    return {
      studentId: props.studentId,
      goalId: initial.goalId,
      domain: initial.domain,
      measurementType: initial.measurementType,
      slots: {
        timeframe: initial.timeframe ?? "",
        conditions: initial.conditions ?? "",
        observable_behavior: initial.observableBehavior ?? "",
        criterion: initial.criterion ?? "",
      },
      statement: initial.statement,
    };
  }
  return {
    studentId: props.studentId,
    goalId: null,
    domain: "academic",
    measurementType: "percent",
    slots: {
      timeframe: "",
      conditions: "",
      observable_behavior: "",
      criterion: "",
    },
    statement: "",
  };
}

export function GoalBuilder(props: GoalBuilderProps) {
  const router = useRouter();
  const [state, setState] = React.useState<BuilderState>(() =>
    emptyState(props),
  );
  const [saving, setSaving] = React.useState(false);
  // Synchronous double-tap guard: setSaving is async, so the button
  // briefly stays enabled between click and re-render. A ref blocks
  // re-entry immediately.
  const inFlight = React.useRef(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeSlot, setActiveSlot] = React.useState<PaletteSlot>("timeframe");

  const isEditing = state.goalId !== null;

  const slotsFilled = SLOTS.every((s) => state.slots[s].trim().length > 0);
  const hasStatement = state.statement.trim().length > 0;
  const canSave = !saving && (slotsFilled || hasStatement);

  function setSlot(slot: PaletteSlot, value: string) {
    setState((s) => ({ ...s, slots: { ...s.slots, [slot]: value } }));
  }

  async function onSave() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError(null);
    try {
      const slotValues = state.slots;
      const headline =
        state.statement.trim() ||
        composedFallback({
          timeframe: slotValues.timeframe,
          conditions: slotValues.conditions,
          observableBehavior: slotValues.observable_behavior,
          criterion: slotValues.criterion,
        });
      // Should never happen — canSave gates this — but a belt-and-
      // suspenders guard avoids posting an empty statement that the API
      // would reject with a generic 400.
      if (!headline.trim()) {
        setError("Add a phrase to at least one slot, or type a headline.");
        return;
      }
      const body = {
        statement: headline,
        timeframe: slotValues.timeframe.trim() || null,
        conditions: slotValues.conditions.trim() || null,
        observableBehavior: slotValues.observable_behavior.trim() || null,
        criterion: slotValues.criterion.trim() || null,
        domain: state.domain,
      };
      const res = state.goalId
        ? await fetch(`/api/goals/${state.goalId}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          })
        : await fetch(`/api/goals`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              ...body,
              studentId: state.studentId,
              measurementType: state.measurementType,
            }),
          });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as {
          error?: string;
          issues?: { path: (string | number)[]; message: string }[];
        };
        const msg = j.issues?.length
          ? j.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; ")
          : (j.error ?? `HTTP ${res.status}`);
        setError(msg);
        return;
      }
      router.push(`/students/${state.studentId}`);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <main className="flex flex-1 flex-col gap-5 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {isEditing ? "Edit goal" : "New goal"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {props.studentDisplayName}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {error ? (
            <span className="max-w-md text-xs text-destructive">{error}</span>
          ) : null}
          {isEditing && state.goalId ? (
            <TexasFormDownload
              scope="goal"
              id={state.goalId}
              label="Texas form"
            />
          ) : null}
          <Button onClick={onSave} disabled={!canSave}>
            <Save className="size-4" />
            {saving ? "Saving…" : "Save goal"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        <section className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Goal metadata
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Field label="Domain">
                <ToggleGroup
                  multiple={false}
                  variant="outline"
                  value={[state.domain]}
                  onValueChange={(arr) => {
                    // multiple=false → 0 or 1 items. Empty means the
                    // user toggled the active button off, which we
                    // ignore to keep a domain always selected.
                    const next = arr[0] as GoalDomain | undefined;
                    if (next)
                      setState((s) => ({ ...s, domain: next }));
                  }}
                  aria-label="Goal domain"
                  className="flex-wrap justify-start gap-1"
                >
                  {DOMAIN_OPTIONS.map((d) => (
                    <ToggleGroupItem key={d} value={d} className="capitalize">
                      {d}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
              <Field
                label="Measurement type"
                hint={
                  isEditing
                    ? "Locked once interactions exist (changing it would invalidate historical data)."
                    : undefined
                }
              >
                <ToggleGroup
                  multiple={false}
                  variant="outline"
                  value={[state.measurementType]}
                  onValueChange={(arr) => {
                    if (isEditing) return;
                    const next = arr[0] as MeasurementType | undefined;
                    if (next)
                      setState((s) => ({ ...s, measurementType: next }));
                  }}
                  aria-label="Measurement type"
                  className="flex-wrap justify-start gap-1"
                  disabled={isEditing}
                >
                  {MEASUREMENT_OPTIONS.map((m) => (
                    <ToggleGroupItem
                      key={m}
                      value={m}
                      disabled={isEditing}
                      className="capitalize"
                    >
                      {m}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
            </CardContent>
          </Card>

          {SLOTS.map((slot) => (
            <SlotInput
              key={slot}
              slot={slot}
              value={state.slots[slot]}
              onChange={(v) => setSlot(slot, v)}
              onFocus={() => setActiveSlot(slot)}
              isActive={activeSlot === slot}
              domain={state.domain}
              measurement={state.measurementType}
            />
          ))}
        </section>

        <aside className="flex flex-col gap-3 self-start lg:sticky lg:top-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Composed preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TexasQAPreview
                timeframe={state.slots.timeframe}
                conditions={state.slots.conditions}
                observableBehavior={state.slots.observable_behavior}
                criterion={state.slots.criterion}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Headline statement
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                value={state.statement}
                onChange={(e) =>
                  setState((s) => ({ ...s, statement: e.target.value }))
                }
                placeholder="(derived from slots if blank)"
              />
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Override the auto-derived statement when the four slots
                don&apos;t compose into the exact wording you want.
              </p>
            </CardContent>
          </Card>

          <GuidancePanel
            context={SLOT_GUIDANCE[activeSlot]}
            title={`${SLOT_LABELS[activeSlot]} guidance`}
          />

          <Badge variant="outline" className="self-start text-[10px]">
            {isEditing ? "Editing existing goal" : "Drafting new goal"}
          </Badge>
        </aside>
      </div>
    </main>
  );
}

// ---------- Slot input (one per slot) ----------

function SlotInput({
  slot,
  value,
  onChange,
  onFocus,
  isActive,
  domain,
  measurement,
}: {
  slot: PaletteSlot;
  value: string;
  onChange: (next: string) => void;
  onFocus: () => void;
  isActive: boolean;
  domain: GoalDomain;
  measurement: MeasurementType;
}) {
  // Phrases are *starter prose*, not parts of a parts-bin. Click a
  // chip to replace the input value; the user always edits afterward.
  // The Texas Q&A and IRIS IEP01 sources both write goals as one
  // sentence per component, so a single free-text Input + suggestion
  // row matches the authoring rhythm better than a multi-select.
  const phrases = React.useMemo(
    () => paletteFor(slot, { domain, measurement }),
    [slot, domain, measurement],
  );
  const matchedSuggestion = phrases.some((p) => p.text === value);

  return (
    <Card
      className={cn(
        "transition",
        isActive && "border-primary/40 ring-1 ring-primary/20",
      )}
      onFocus={onFocus}
      onClick={onFocus}
    >
      <CardHeader className="pb-2">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {SLOT_LABELS[slot]}
        </Label>
      </CardHeader>
      <CardContent>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={SLOT_PLACEHOLDERS[slot]}
          className="w-full"
          aria-label={SLOT_LABELS[slot]}
        />
        {phrases.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {phrases.slice(0, 8).map((p) => {
              const selected = value === p.text;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChange(p.text)}
                  aria-pressed={selected}
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[11px] transition",
                    selected
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted",
                  )}
                >
                  {p.text}
                </button>
              );
            })}
          </div>
        ) : null}
        {value && matchedSuggestion ? (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Suggestion selected · edit above to customize.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ---------- Field wrapper ----------

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="text-[11px] text-muted-foreground">{hint}</span>
      ) : null}
    </div>
  );
}
