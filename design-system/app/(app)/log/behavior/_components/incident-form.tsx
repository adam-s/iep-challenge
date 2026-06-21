"use client";

import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  Camera,
  CircleCheck,
  ChevronDown,
  Clock,
  Info,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  behaviorPurposes,
  behaviorTagPalette,
  intensityScale,
  type BehaviorIntensity,
} from "@/lib/sample/logs";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

// The fast A-B-C entry form. Interactive (purpose toggle, tag chips, intensity)
// so it's a client island under the route — the page that hosts it stays an
// SSR-clean server component (HARD RULE 5).
export function IncidentForm() {
  const [purpose, setPurpose] = useState<string>(behaviorPurposes[0].value);
  const [tags, setTags] = useState<Set<string>>(
    new Set(["verbal-refusal", "task-avoidance"]),
  );
  const [intensity, setIntensity] = useState<BehaviorIntensity>(2);

  const toggleTag = (t: string) =>
    setTags((prev) => {
      const next = new Set(prev);
      if (next.has(t)) {
        next.delete(t);
      } else {
        next.add(t);
      }
      return next;
    });

  const intensityWord = intensityScale.find((i) => i.value === intensity)?.word;

  return (
    <Card tone="accent" className="gap-0 p-0">
      <header className="flex flex-col gap-3 border-b border-border px-6 py-4 md:flex-row md:items-center md:justify-between">
        <div>
          <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3" strokeWidth={1.75} />
            New incident
          </SectionLabel>
          <Heading variant="section" className="mt-1">
            Log what you observed
          </Heading>
        </div>
        <span className="inline-flex items-center gap-1.5 text-label text-muted-foreground">
          <Info className="size-3.5" strokeWidth={1.75} />
          Person-first, observational — what you saw, not what you concluded.
        </span>
      </header>

      <div className="space-y-4 px-6 py-4">
        <PurposeToggle value={purpose} onChange={setPurpose} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Picker label="Student" value="Jordan P." Icon={UserRound} />
          <Picker label="When" value="Today, 10:14 am" Icon={Calendar} />
          <Picker label="Setting" value="General ed · math, period 3" Icon={Clock} />
        </div>

        <PromptedBox
          letter="A"
          label="Antecedent — what was happening just before"
          placeholder="What was the room doing? What was the student asked to do?"
          defaultValue="Asked to start independent multi-step word problems."
        />
        <PromptedBox
          letter="B"
          label="Behavior — what you saw, in observable terms"
          placeholder="What did the student do, exactly? Avoid labels."
          defaultValue="Refused verbally; put head down; pushed the paper away."
        >
          <TagPicker tags={tags} onToggle={toggleTag} />
        </PromptedBox>
        <PromptedBox
          letter="C"
          label="Consequence — what happened next"
          placeholder="What did adults do? How did the student respond?"
          defaultValue="Offered a 2-minute break and partner work; returned to task within four minutes."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Duration (minutes)">
            <Input type="number" defaultValue={4} className="font-mono tabular-nums" />
          </Field>
          <IntensityField value={intensity} onChange={setIntensity} word={intensityWord} />
        </div>
      </div>

      <footer className="flex flex-col gap-3 border-t border-border bg-card px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            <Camera strokeWidth={1.75} />
            Attach a photo
          </Button>
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            Save as draft
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            Save &amp; log another
          </Button>
          <Button size="sm">
            <CircleCheck strokeWidth={1.75} />
            Save incident
            <ArrowRight strokeWidth={2} />
          </Button>
        </div>
      </footer>
    </Card>
  );
}

function PurposeToggle({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SectionLabel>
        What is this entry for?
      </SectionLabel>
      <div role="radiogroup" aria-label="Entry purpose" className="flex gap-1.5">
        {behaviorPurposes.map((p) => {
          const on = p.value === value;
          return (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={on}
              title={p.hint}
              onClick={() => onChange(p.value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-label transition-colors",
                on
                  ? "border-primary bg-card font-medium text-primary"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              {p.label}
              <span className="font-mono text-micro">→ {p.routesTo}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Picker({
  label,
  value,
  Icon,
}: {
  label: string;
  value: string;
  Icon: typeof UserRound;
}) {
  return (
    <Field label={label}>
      <button
        type="button"
        className="flex w-full items-center justify-between rounded-lg border border-input bg-card px-2 py-2 text-body text-foreground"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Icon className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          <span className="truncate">{value}</span>
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      </button>
    </Field>
  );
}

function PromptedBox({
  letter,
  label,
  placeholder,
  defaultValue,
  children,
}: {
  letter: string;
  label: string;
  placeholder: string;
  defaultValue: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-label font-semibold text-primary-foreground">
          {letter}
        </span>
        <span className="text-body font-medium text-foreground">{label}</span>
      </div>
      <Textarea
        rows={3}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className="mt-2 resize-none text-body leading-relaxed"
      />
      {children}
    </div>
  );
}

function TagPicker({
  tags,
  onToggle,
}: {
  tags: Set<string>;
  onToggle: (t: string) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-label text-muted-foreground">Tags</span>
      {behaviorTagPalette.map((t) => {
        const on = tags.has(t);
        return (
          <button
            key={t}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(t)}
            className={cn(
              "rounded-full border px-2 py-0.5 text-label transition-colors",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted",
            )}
          >
            {t}
          </button>
        );
      })}
    </div>
  );
}

function IntensityField({
  value,
  onChange,
  word,
}: {
  value: BehaviorIntensity;
  onChange: (v: BehaviorIntensity) => void;
  word?: string;
}) {
  return (
    <Field
      label="Intensity"
      hint={`${value} of 5 · ${word} · 1 = minor, 5 = required safety response`}
    >
      <div
        role="radiogroup"
        aria-label="Intensity"
        className="flex items-center gap-1.5"
      >
        {intensityScale.map(({ value: n }) => {
          const on = n <= value;
          const active = n === value;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(n)}
              className={cn(
                "flex h-9 flex-1 items-center justify-center rounded-md border text-body transition-colors",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              <Num className="text-body">{n}</Num>
            </button>
          );
        })}
      </div>
    </Field>
  );
}
