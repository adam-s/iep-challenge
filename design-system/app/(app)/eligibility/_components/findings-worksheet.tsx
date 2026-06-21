"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleHelp,
  FileText,
  Minus,
  ScrollText,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { CommitBar } from "@/components/ui/commit-bar";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import {
  eligibilityFindings,
  eligibilityStudent,
  type EligibilityFinding,
  type FindingAnswer,
} from "@/lib/sample/eval-workflow";
import { SectionLabel } from "@/components/ui/section";

const ANSWER_META: Record<
  FindingAnswer,
  { label: string; icon: typeof Check; on: string; dot: string }
> = {
  yes: {
    label: "Yes",
    icon: Check,
    on: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
    dot: "bg-status-ok",
  },
  unknown: {
    label: "More info",
    icon: CircleHelp,
    on: "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
    dot: "bg-status-warning",
  },
  no: {
    label: "No",
    icon: Minus,
    on: "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
    dot: "bg-status-overdue",
  },
};

const ORDER: FindingAnswer[] = ["yes", "unknown", "no"];

export function FindingsWorksheet() {
  const [answers, setAnswers] = useState<Record<string, FindingAnswer>>(() =>
    Object.fromEntries(eligibilityFindings.map((f) => [f.id, f.answer])),
  );
  const [basis, setBasis] = useState("");

  const values = eligibilityFindings.map((f) => answers[f.id]);
  const allAnswered = values.every((a) => a === "yes" || a === "no");
  const allYes = values.every((a) => a === "yes");
  const hasBasis = basis.trim().length >= 12;
  const ready = allAnswered && hasBasis;

  const blocked = !allAnswered
    ? `${values.filter((a) => a !== "yes" && a !== "no").length} of 3 findings still need a clear yes or no.`
    : !hasBasis
      ? "Write the basis for the decision before recording it."
      : undefined;

  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {eligibilityFindings.map((f) => (
          <li key={f.id}>
            <FindingCard
              finding={f}
              answer={answers[f.id]}
              onAnswer={(a) => setAnswers((prev) => ({ ...prev, [f.id]: a }))}
            />
          </li>
        ))}
      </ol>

      <DecisionCard
        allAnswered={allAnswered}
        allYes={allYes}
        basis={basis}
        onBasis={setBasis}
        ready={ready}
        blocked={blocked}
      />
    </div>
  );
}

function FindingCard({
  finding,
  answer,
  onAnswer,
}: {
  finding: EligibilityFinding;
  answer: FindingAnswer;
  onAnswer: (a: FindingAnswer) => void;
}) {
  const dot = ANSWER_META[answer].dot;
  return (
    <Card className="gap-0 p-0">
      <header className="flex flex-col gap-4 border-b border-border px-4 py-4 md:flex-row md:items-start md:gap-4">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-label font-semibold text-primary-foreground">
          {finding.number}
        </span>
        <div className="min-w-0 flex-1">
          <SectionLabel>
            {finding.short}
          </SectionLabel>
          <Heading variant="section" as="h3" className="mt-0.5">
            {finding.label}
          </Heading>
          <p className="mt-1 max-w-prose text-body leading-relaxed text-muted-foreground">
            {finding.question}
          </p>
        </div>
        <AnswerPicker value={answer} onChange={onAnswer} />
      </header>

      <div className="px-4 py-4">
        <SectionLabel>
          Evidence the team is using
        </SectionLabel>
        <ul className="mt-2 space-y-1.5">
          {finding.evidence.map((e) => (
            <li
              key={e}
              className="flex items-start gap-2 text-body leading-relaxed text-foreground"
            >
              <span
                aria-hidden
                className={cn("mt-2 size-1.5 shrink-0 rounded-full", dot)}
              />
              {e}
            </li>
          ))}
        </ul>

        <Accordion type="single" collapsible className="mt-3">
          <AccordionItem value="cite" className="border-none">
            <AccordionTrigger className="py-1.5 text-label font-normal text-muted-foreground hover:no-underline hover:text-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ScrollText className="size-3.5" strokeWidth={1.75} />
                What does the regulation say?
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <div className="rounded-md border border-border bg-surface-sunk px-3 py-2">
                <div className="font-mono text-micro text-muted-foreground">
                  {finding.citation.title}
                </div>
                <p className="mt-1.5 font-mono text-label leading-relaxed text-foreground">
                  {finding.citation.body}
                </p>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </Card>
  );
}

function AnswerPicker({
  value,
  onChange,
}: {
  value: FindingAnswer;
  onChange: (a: FindingAnswer) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Finding answer"
      className="flex shrink-0 gap-1"
    >
      {ORDER.map((key) => {
        const meta = ANSWER_META[key];
        const on = key === value;
        const Icon = meta.icon;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-label transition-colors",
              on
                ? cn(meta.on, "font-medium")
                : "border-border bg-card text-muted-foreground hover:bg-muted",
            )}
          >
            <Icon className="size-3.5" strokeWidth={2} />
            {meta.label}
          </button>
        );
      })}
    </div>
  );
}

function DecisionCard({
  allAnswered,
  allYes,
  basis,
  onBasis,
  ready,
  blocked,
}: {
  allAnswered: boolean;
  allYes: boolean;
  basis: string;
  onBasis: (v: string) => void;
  ready: boolean;
  blocked?: string;
}) {
  const outcome = !allAnswered
    ? "pending"
    : allYes
      ? "eligible"
      : "not-eligible";

  const verb =
    outcome === "eligible" ? "Record eligibility" : outcome === "not-eligible" ? "Record finding" : "Record decision";

  return (
    <Card className="gap-0 p-0">
      <header
        className={cn(
          "flex items-center justify-between gap-3 border-b border-border px-4 py-3",
          outcome === "eligible" && "bg-status-ok-surface",
          outcome === "not-eligible" && "bg-status-overdue-surface",
          outcome === "pending" && "bg-surface-sunk",
        )}
      >
        <SectionLabel>
          The decision
        </SectionLabel>
        <Badge
          variant="outline"
          tone={
            outcome === "eligible"
              ? "ok"
              : outcome === "not-eligible"
                ? "overdue"
                : "none"
          }
          className={cn(
            "font-normal",
            outcome === "pending" && "border-border text-muted-foreground",
          )}
        >
          {outcome === "eligible"
            ? "Eligible"
            : outcome === "not-eligible"
              ? "Not eligible"
              : "Not yet decided"}
        </Badge>
      </header>

      <div className="px-4 py-4">
        <Heading variant="section">
          {outcome === "eligible"
            ? `${eligibilityStudent.shortName} is eligible for special-education services.`
            : outcome === "not-eligible"
              ? "The team finds Theo is not eligible at this time."
              : "Answer all three findings to reach a decision."}
        </Heading>
        <p className="mt-2 max-w-prose text-body leading-relaxed text-muted-foreground">
          {outcome === "eligible"
            ? "All three required findings are answered yes with evidence on file. Open the plan composer to draft the initial plan; consent for services goes to the family alongside it."
            : outcome === "not-eligible"
              ? "At least one finding is answered no. Document the basis below; a notice of the finding will be drafted for the family."
              : "Each finding needs a clear yes or no. A 'more info' answer means the team should gather data or revisit the existing data before deciding."}
        </p>

        <div className="mt-4">
          <Label htmlFor="basis" className="text-label">
            Basis for the decision
          </Label>
          <Textarea
            id="basis"
            name="basis"
            rows={3}
            value={basis}
            onChange={(e) => onBasis(e.target.value)}
            placeholder="In one or two sentences, state what the three findings rest on — the evidence the team weighed and the conclusion it reached."
            className="mt-1.5 resize-none text-body leading-relaxed"
          />
          <p className="mt-1.5 text-micro text-muted-foreground">
            This becomes the written summary the family sees on the notice.
          </p>
        </div>
      </div>

      <CommitBar
        ready={ready}
        blockedReason={blocked}
        note="Records the determination and starts the family notice."
      >
        <Button variant="outline" asChild>
          <Link href="/pipeline">Save and close</Link>
        </Button>
        <Button disabled={!ready}>
          {outcome === "eligible" ? (
            <FileText strokeWidth={1.75} />
          ) : null}
          {verb}
          <ArrowRight strokeWidth={1.75} />
        </Button>
      </CommitBar>
    </Card>
  );
}
