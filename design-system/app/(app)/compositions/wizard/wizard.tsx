"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Columns, Rail } from "@/components/layout";
import { Heading } from "@/components/ui/heading";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { SectionLabel } from "@/components/ui/section";
import { Num } from "@/components/ui/num";

const steps = [
  { label: "Existing data", hint: "What the team already has on file." },
  { label: "New assessments", hint: "Which areas need fresh data." },
  { label: "Team & timeline", hint: "Who participates and by when." },
  { label: "Review & route", hint: "Confirm and send for consent." },
];

export function Wizard() {
  const [current, setCurrent] = React.useState(1);
  const last = steps.length - 1;
  const progress = Math.round(((current + 1) / steps.length) * 100);

  return (
    <Columns preset="rail-main" className="[--nav-w:14rem]">
      <Rail>
        <ol className="space-y-1 border-l border-border">
          {steps.map((s, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={s.label} className="-ml-px">
                <button
                  type="button"
                  onClick={() => i <= current && setCurrent(i)}
                  disabled={i > current}
                  className={cn(
                    "flex w-full items-start gap-3 border-l-2 border-transparent py-2 pl-4 text-left transition-colors",
                    active && "border-l-primary",
                    i > current && "cursor-not-allowed",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full text-micro font-medium",
                      done
                        ? "bg-primary text-primary-foreground"
                        : active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {done ? <Check className="size-3" strokeWidth={2.5} /> : <Num className="text-micro font-medium">{i + 1}</Num>}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block text-body",
                        active
                          ? "font-medium text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {s.label}
                    </span>
                    <span className="block text-label leading-snug text-muted-foreground">
                      {s.hint}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </Rail>

      <main className="min-w-0">
        <div className="mb-6">
          <div className="mb-1.5 flex items-baseline justify-between">
            <SectionLabel tone="accent">
              Step {current + 1} of {steps.length}
            </SectionLabel>
            <Num variant="meta">
              {progress}%
            </Num>
          </div>
          <Progress value={progress} />
        </div>

        <div className="max-w-2xl">
          <StepBody current={current} />
        </div>

        <div className="mt-8 flex max-w-2xl items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={current === 0}
            onClick={() => setCurrent((c) => Math.max(0, c - 1))}
          >
            <ArrowLeft />
            Back
          </Button>
          {current < last ? (
            <Button size="sm" onClick={() => setCurrent((c) => c + 1)}>
              Next: {steps[current + 1].label}
              <ArrowRight />
            </Button>
          ) : (
            <Button size="sm">Send for consent</Button>
          )}
        </div>
      </main>
    </Columns>
  );
}

function StepBody({ current }: { current: number }) {
  if (current === 0) {
    return (
      <Section
        title="What the team already has on file"
        lead="Review existing data before deciding what new data the re-evaluation needs."
      >
        <ul className="space-y-2">
          {[
            "Most recent IEP and progress notes",
            "Cognitive evaluation (3 years old)",
            "Classroom work samples and curriculum-based measures",
          ].map((item) => (
            <li
              key={item}
              className="flex items-center gap-3 rounded-md border border-border px-4 py-3 text-body text-foreground"
            >
              <Check className="size-4 shrink-0 text-status-ok" strokeWidth={2} />
              {item}
            </li>
          ))}
        </ul>
      </Section>
    );
  }

  if (current === 1) {
    return (
      <Section
        title="What new data do we need?"
        lead="Tick what isn't already covered by existing reports. The team can revise this at the planning meeting."
      >
        <fieldset className="space-y-3">
          {[
            { label: "Cognitive", note: "Existing data is over 3 years old.", def: true },
            { label: "Academic achievement", note: "Recent curriculum-based measures on file.", def: false },
            { label: "Speech and language", note: "Parent raised new concerns.", def: true },
            { label: "Social-emotional", note: "No new concerns reported.", def: false },
          ].map((a) => (
            <label
              key={a.label}
              className="flex items-start gap-3 rounded-md border border-border px-4 py-3"
            >
              <Checkbox defaultChecked={a.def} aria-label={a.label} className="mt-0.5" />
              <span>
                <span className="block text-body text-foreground">{a.label}</span>
                <span className="block text-label text-muted-foreground">
                  {a.note}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      </Section>
    );
  }

  if (current === 2) {
    return (
      <Section
        title="Who participates, and by when?"
        lead="Set the meeting window. The consent clock starts when the notice is sent."
      >
        <div className="space-y-2 rounded-md border border-border p-4">
          <SectionLabel>
            Proposed meeting window
          </SectionLabel>
          <RadioGroup defaultValue="w2" aria-label="Proposed meeting window">
            {[
              { v: "w1", label: "Week of June 2", note: "Earliest the assessor is available." },
              { v: "w2", label: "Week of June 9", note: "Works for both family contacts." },
              { v: "w3", label: "Week of June 16", note: "Latest within the timeline." },
            ].map((o) => (
              <label
                key={o.v}
                className="flex items-start gap-3 rounded-md px-2 py-2 hover:bg-muted"
              >
                <RadioGroupItem value={o.v} aria-label={o.label} className="mt-0.5" />
                <span>
                  <span className="block text-body text-foreground">
                    {o.label}
                  </span>
                  <span className="block text-label text-muted-foreground">
                    {o.note}
                  </span>
                </span>
              </label>
            ))}
          </RadioGroup>
        </div>
      </Section>
    );
  }

  return (
    <Section
      title="Review & route for consent"
      lead="Confirm the plan before it goes to the family for signed consent."
    >
      <dl className="divide-y divide-border rounded-md border border-border">
        <Summary label="New data areas" value="Cognitive · Speech and language" />
        <Summary label="Meeting window" value="Week of June 9" />
        <Summary label="Participants" value="Case manager, family, SLP, evaluator" />
        <Summary label="Consent" value="Sent to family on send" />
      </dl>
    </Section>
  );
}

function Section({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Heading variant="section">
        {title}
      </Heading>
      <p className="mt-1 text-body leading-relaxed text-muted-foreground">
        {lead}
      </p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="text-body text-foreground">{value}</dd>
    </div>
  );
}
