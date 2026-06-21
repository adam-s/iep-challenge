import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  GitCompare,
  Info,
  Save,
  Sparkles,
  Target,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { draftGoal, type SmartCriterion } from "@/lib/sample/goal";
import { Heading } from "@/components/ui/heading";
import { SectionLabel } from "@/components/ui/section";

export default function GoalBuilderPage() {
  const allGreen = draftGoal.smart.every((c) => c.met);
  return (
    <Page>
      <PageBody>
        <nav className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Link href="/composer" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3" strokeWidth={1.75} />
            Plan composer
          </Link>
          <span>·</span>
          <span className="text-foreground">Goal builder</span>
        </nav>

        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
              <Target className="size-3" strokeWidth={1.75} />
              New annual goal
            </SectionLabel>
            <Heading variant="page" className="mt-1">
              {draftGoal.area}
            </Heading>
            <p className="mt-1 max-w-2xl text-body text-muted-foreground">
              Write the goal once. The rubric tells you when it&apos;s tight
              enough to land in the plan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline">Save draft</Button>
            <Button disabled={!allGreen}>
              <Save />
              Add to plan
              <ArrowRight />
            </Button>
          </div>
        </header>

        <Columns preset="main-rail">
          <Editor />
          <Rail>
            <SmartRubric allGreen={allGreen} />
            <Variants />
          </Rail>
        </Columns>

        <PlanPreview />
      </PageBody>
    </Page>
  );
}

function Editor() {
  return (
    <Card className="gap-0 p-0">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <Heading variant="card" as="h2">Goal text</Heading>
        <button className="inline-flex items-center gap-1.5 text-label text-primary">
          <Sparkles className="size-3" strokeWidth={1.75} />
          Suggest a tighter draft
        </button>
      </header>
      <div className="px-4 py-4">
        <Textarea
          rows={5}
          defaultValue={draftGoal.textDraft}
          aria-label="Goal text"
          className="max-w-3xl resize-none text-body leading-relaxed"
        />
        <div className="mt-1.5 flex items-center justify-between text-micro text-muted-foreground">
          <span>
            {draftGoal.textDraft.length} characters · keep it under ~300 for
            family readability
          </span>
          <span className="inline-flex items-center gap-1">
            <Info className="size-3" strokeWidth={1.75} />
            Family will see a plain-language version
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Field label="Baseline" value={draftGoal.baseline} />
          <Field label="Aim" value={draftGoal.aim} accent />
          <Field label="Cadence" value={draftGoal.cadence} />
        </div>

        <div className="mt-4">
          <SectionLabel as="label">
            Measurement source
          </SectionLabel>
          <button className="mt-1 flex w-full items-center justify-between rounded-md border border-input bg-card px-3 py-2 text-body text-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="size-2 rounded-full bg-primary" />
              {draftGoal.measurementSource}
            </span>
            <ChevronDown className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
          </button>
          <p className="mt-1 text-micro text-muted-foreground">
            This probe is already wired to Alex&apos;s caseload.
          </p>
        </div>
      </div>
    </Card>
  );
}

function Field({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div>
      <SectionLabel>
        {label}
      </SectionLabel>
      <Num
        className={cn(
          "mt-1 block rounded-md border px-3 py-2 text-body",
          accent
            ? "border-surface-accent-border bg-surface-accent text-primary"
            : "border-border bg-card text-foreground",
        )}
      >
        {value}
      </Num>
    </div>
  );
}

function SmartRubric({ allGreen }: { allGreen: boolean }) {
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <SectionLabel>
          Live check · SMART
        </SectionLabel>
        <Badge
          className="font-normal"
          variant="outline"
          tone={allGreen ? "ok" : "warning"}
        >
          {allGreen ? "All five — ready" : "Not yet"}
        </Badge>
      </header>
      <ul className="divide-y divide-border">
        {draftGoal.smart.map((c) => (
          <li key={c.key}>
            <RubricRow criterion={c} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function RubricRow({ criterion }: { criterion: SmartCriterion }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
          criterion.met
            ? "bg-status-ok-surface text-status-ok-fg"
            : "bg-muted text-muted-foreground",
        )}
      >
        {criterion.met ? (
          <CheckCircle2 className="size-3.5" strokeWidth={1.75} />
        ) : (
          <Info className="size-3.5" strokeWidth={1.75} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-body font-medium text-foreground">
          {criterion.label}
        </div>
        <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
          {criterion.hint}
        </p>
      </div>
    </div>
  );
}

function Variants() {
  return (
    <Card className="gap-0 p-0">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <GitCompare className="size-3 text-muted-foreground" strokeWidth={1.75} />
        <SectionLabel>
          Try a variant
        </SectionLabel>
      </header>
      <ul className="divide-y divide-border">
        {draftGoal.variants.map((v) => (
          <li key={v.label} className="px-4 py-3">
            <div className="text-body text-foreground">{v.label}</div>
            <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
              {v.reason}
            </p>
            <button className="mt-1.5 text-micro font-medium text-primary">
              Swap in
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PlanPreview() {
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <header className="flex items-center justify-between border-b border-surface-accent-border bg-surface-accent px-4 py-3">
        <div>
          <Heading variant="card">
            Preview · how this lands in the plan
          </Heading>
          <p className="text-label text-muted-foreground">
            Goal #2 of 4 · sits in the Annual goals section.
          </p>
        </div>
        <Link
          href="/family"
          className="inline-flex items-center gap-1 text-label font-medium text-primary"
        >
          See the family version <ArrowRight className="size-3" strokeWidth={2} />
        </Link>
      </header>
      <div className="px-6 py-6">
        <SectionLabel>
          Annual goal · {draftGoal.area}
        </SectionLabel>
        <p className="mt-2 max-w-prose text-body leading-relaxed text-foreground">
          {draftGoal.textDraft}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-label text-muted-foreground">
          <span>
            Baseline{" "}
            <span className="font-mono text-foreground">{draftGoal.baseline}</span>
          </span>
          <span>
            Aim <span className="font-mono text-primary">{draftGoal.aim}</span>
          </span>
          <span>
            Probe <span className="text-foreground">{draftGoal.measurementSource}</span>{" "}
            · {draftGoal.cadence.toLowerCase()}
          </span>
        </div>
      </div>
    </Card>
  );
}
