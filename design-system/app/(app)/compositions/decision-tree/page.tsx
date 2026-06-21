import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ScrollText,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateRibbon } from "@/components/ui/state-ribbon";
import { SectionLabel } from "@/components/ui/section";
import { cn } from "@/lib/utils";
import { Heading } from "@/components/ui/heading";

// Decision tree — a flowchart that highlights the path walked so far and mutes
// the branches not taken. Worked example: a manifestation determination after a
// disciplinary incident — two yes/no questions point at three outcomes. The same
// shape fits eligibility and interim-placement decisions. Server-rendered; the
// statute text lives only in the disclosure at the bottom.
type Answer = "yes" | "no" | "unanswered";

// The team's recorded answers for this case.
const answers = {
  q1: "no" as Answer, // Was the behavior caused by the disability?
  q2: "yes" as Answer, // Was the plan being implemented as written?
};

const outcomeB = answers.q1 === "no" && answers.q2 === "yes";
const outcomeC = answers.q1 === "no" && answers.q2 === "no";
const outcomeA = answers.q1 === "yes";

export default function DecisionTreePage() {
  return (
    <Page>
      <Link
        href="/compositions"
        className="mt-6 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        Compositions
      </Link>
      <PageHeader
        eyebrow="Composition · Decision tree"
        title="A flowchart that knows where you are."
        description="Worked example: after a disciplinary incident, the team decides whether the behavior was caused by the disability, and whether the plan was being followed. Two questions point at three outcomes; the path walked so far is lit, the rest is muted."
      />
      <PageBody>
        <Card className="gap-0 p-4">
          <StateRibbon
            steps={[
              { state: "incident", label: "Discipline event" },
              { state: "opened", label: "Review opened" },
              { state: "questions", label: "Questions answered" },
              { state: "outcome", label: "Outcome", kind: "terminal-success" },
            ]}
            current="questions"
            waitingOn="the team to confirm the determination"
          />
        </Card>

        {/* Flow */}
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-sunk px-4 py-3">
            <span className="text-body font-medium text-foreground">
              Was the behavior caused by the disability — or by the plan not
              being followed?
            </span>
            <span className="text-label text-muted-foreground">
              Answers save as the team goes.
            </span>
          </header>

          <div className="space-y-3 px-4 py-8 md:px-8">
            {/* Start */}
            <div className="flex flex-col items-center gap-2">
              <Node
                kind="start"
                title="Disciplinary incident"
                sub="May 6 · lunchroom"
                walked
              />
              <Stem />
            </div>

            {/* Q1 */}
            <div className="flex flex-col items-center gap-2">
              <Node
                kind="question"
                title="Was the behavior caused by Alex's disability?"
                sub="The team reviews evaluation data, observation logs, and the functional behavior assessment."
                walked
                answer={answers.q1}
              />
            </div>

            {/* Q1 branches */}
            <Branch
              leftLabel="Yes"
              rightLabel="No"
              walked={answers.q1 === "yes" ? "left" : answers.q1 === "no" ? "right" : null}
              left={
                <Node
                  kind="outcome"
                  tone="warning"
                  title="Outcome A — Manifestation"
                  sub="The behavior is a manifestation of the disability. Return to placement; review the plan; conduct an FBA and behavior plan."
                  walked={outcomeA}
                  muted={!outcomeA}
                />
              }
              right={
                <Node
                  kind="question"
                  title="Was the plan being implemented as written?"
                  sub="Check service logs and accommodation fidelity for the period leading up to the incident."
                  walked={answers.q1 === "no"}
                  muted={answers.q1 !== "no"}
                  answer={answers.q2}
                />
              }
            />

            {/* Q2 branches */}
            <Branch
              leftLabel="Yes"
              rightLabel="No"
              walked={outcomeB ? "left" : outcomeC ? "right" : null}
              left={
                <Node
                  kind="outcome"
                  tone="ok"
                  title="Outcome B — Discipline may proceed"
                  sub="Not a manifestation, and the plan was being implemented. Standard discipline applies, with services continuing."
                  walked={outcomeB}
                  muted={!outcomeB}
                />
              }
              right={
                <Node
                  kind="outcome"
                  tone="warning"
                  title="Outcome C — Plan not implemented"
                  sub="The plan was not being implemented. Implementation gaps must be remediated; discipline cannot proceed on this incident alone."
                  walked={outcomeC}
                  muted={!outcomeC}
                />
              }
            />
          </div>
        </section>

        {/* Where this lands */}
        <section className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div>
            <SectionLabel>Where this lands</SectionLabel>
            <p className="mt-1 max-w-2xl text-body leading-relaxed text-foreground">
              The team answered <span className="font-medium">No</span> to the
              first question and <span className="font-medium">Yes</span> to the
              second. Outcome B applies: discipline may proceed and services
              continue. A signed determination letter goes to the family today.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Button size="sm">
              Generate determination letter
              <ArrowRight />
            </Button>
            <Button variant="outline" size="sm">
              Revisit the second question
            </Button>
          </div>
        </section>

        {/* Disclosure — statute text lives here only */}
        <details className="group max-w-3xl overflow-hidden rounded-lg border border-border bg-card">
          <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-label text-muted-foreground">
            <ChevronRight
              className="size-3.5 transition-transform group-open:rotate-90"
              strokeWidth={1.75}
            />
            <ScrollText className="size-3.5" strokeWidth={1.75} />
            Where does this two-question structure come from?
          </summary>
          <div className="border-t border-border bg-surface-sunk px-4 py-4">
            <div className="font-mono text-micro text-muted-foreground">
              34 CFR § 300.530(e)(1)
            </div>
            <p className="mt-1 font-mono text-label leading-relaxed text-foreground">
              Within 10 school days of any decision to change the placement of a
              child with a disability because of a violation of a code of student
              conduct, the LEA, the parent, and relevant members of the child&apos;s
              IEP Team must review all relevant information in the student&apos;s file
              to determine — (i) if the conduct in question was caused by, or had
              a direct and substantial relationship to, the child&apos;s disability;
              or (ii) if the conduct in question was the direct result of the
              LEA&apos;s failure to implement the IEP.
            </p>
            <p className="mt-3 text-label text-muted-foreground">
              The two questions in this tree map directly onto (i) and (ii).
            </p>
          </div>
        </details>
      </PageBody>
    </Page>
  );
}

function Stem() {
  return <span aria-hidden className="block h-5 w-px bg-border" />;
}

function Branch({
  left,
  right,
  leftLabel,
  rightLabel,
  walked,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  leftLabel: string;
  rightLabel: string;
  walked: "left" | "right" | null;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="flex flex-col items-center gap-2">
        <BranchLabel label={leftLabel} walked={walked === "left"} />
        {left}
      </div>
      <div className="flex flex-col items-center gap-2">
        <BranchLabel label={rightLabel} walked={walked === "right"} />
        {right}
      </div>
    </div>
  );
}

function BranchLabel({ label, walked }: { label: string; walked: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-micro font-medium uppercase tracking-[0.12em]",
        walked
          ? "bg-primary text-primary-foreground"
          : "bg-muted text-muted-foreground",
      )}
    >
      {label}
    </span>
  );
}

const NODE_KIND_LABEL = {
  start: "Start",
  question: "Question",
  outcome: "Outcome",
} as const;

function Node({
  kind,
  title,
  sub,
  tone,
  walked,
  muted,
  answer,
}: {
  kind: "start" | "question" | "outcome";
  title: string;
  sub?: string;
  tone?: "ok" | "warning";
  walked?: boolean;
  muted?: boolean;
  answer?: Answer;
}) {
  const walkedSurface =
    kind === "outcome"
      ? tone === "ok"
        ? "border-status-ok-border bg-status-ok-surface"
        : "border-status-warning-border bg-status-warning-surface"
      : kind === "question"
        ? "border-surface-accent-border bg-surface-accent"
        : "border-border bg-muted";
  const eyebrowColor =
    kind === "outcome"
      ? tone === "ok"
        ? "text-status-ok-fg"
        : "text-status-warning-fg"
      : kind === "question"
        ? "text-primary"
        : "text-muted-foreground";

  return (
    <div
      className={cn(
        "w-full max-w-md rounded-lg border p-4 transition-opacity",
        walked ? walkedSurface : "border-border bg-card",
        muted && "opacity-60",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={cn(
            "text-micro font-medium uppercase tracking-[0.12em]",
            walked ? eyebrowColor : "text-muted-foreground",
          )}
        >
          {NODE_KIND_LABEL[kind]}
        </span>
        {answer && answer !== "unanswered" ? (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-micro font-medium",
              answer === "yes"
                ? "bg-status-ok-surface text-status-ok-fg"
                : "bg-status-warning-surface text-status-warning-fg",
            )}
          >
            Answered: {answer === "yes" ? "Yes" : "No"}
          </span>
        ) : null}
      </div>
      <Heading variant="card" className="mt-2 leading-snug">
        {title}
      </Heading>
      {sub ? (
        <p className="mt-1 text-label leading-relaxed text-muted-foreground">
          {sub}
        </p>
      ) : null}
    </div>
  );
}
