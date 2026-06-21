"use client";

// The two-prong determination is interactive — the team picks yes/no for each
// prong and writes a basis, and the binding "Record determination" verb stays
// disabled until at least one prong is "yes" AND both bases are written. That
// state (radio selection + textarea text) lives in React, so the form is a
// client island; the server page renders the header, the discipline context,
// the lifecycle ribbon, and the CFR disclosure around it. The CommitBar shows
// the BODY of what's being bound (both prong answers + bases) directly above it,
// per the root rule, and never dead-ends — it always names what's missing.

import * as React from "react";
import { CheckCircle2, FileText, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CommitBar } from "@/components/ui/commit-bar";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ManifestationProng } from "@/lib/sample/compliance-workflow";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

type Answer = "" | "yes" | "no";

export function DeterminationForm({ prongs }: { prongs: ManifestationProng[] }) {
  const [answers, setAnswers] = React.useState<Record<string, Answer>>(() =>
    Object.fromEntries(prongs.map((p) => [p.id, "" as Answer])),
  );
  const [bases, setBases] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(prongs.map((p) => [p.id, ""])),
  );

  const bothAnswered = prongs.every((p) => answers[p.id] !== "");
  const bothBasesWritten = prongs.every((p) => bases[p.id].trim().length > 0);
  const anyYes = prongs.some((p) => answers[p.id] === "yes");
  const ready = bothAnswered && bothBasesWritten && anyYes;

  const blockedReason = !bothAnswered
    ? "Answer both prongs before recording the determination."
    : !bothBasesWritten
      ? "Write the team's basis for each prong — the determination must be documented."
      : !anyYes
        ? "Both prongs are answered no — confirm the basis, then record that the conduct was not a manifestation."
        : undefined;

  // When at least one prong is yes, the conduct IS a manifestation.
  const outcome = anyYes ? "manifestation" : bothAnswered ? "not-manifestation" : null;

  return (
    <Card className="gap-0 p-0">
      <div className="space-y-4 p-4">
        {prongs.map((p) => (
          <ProngCard
            key={p.id}
            prong={p}
            answer={answers[p.id]}
            basis={bases[p.id]}
            onAnswer={(v) => setAnswers((a) => ({ ...a, [p.id]: v }))}
            onBasis={(v) => setBases((b) => ({ ...b, [p.id]: v }))}
          />
        ))}

        {outcome ? <OutcomeLine outcome={outcome} /> : null}
      </div>

      <CommitBar
        ready={ready}
        blockedReason={blockedReason}
        note={
          outcome === "manifestation"
            ? "A yes on either prong means the conduct is a manifestation — placement may not change."
            : "Both prongs answered no — the team may proceed with the disciplinary change of placement."
        }
      >
        <Button variant="outline">Save draft</Button>
        <Button disabled={!ready}>
          <FileText />
          Record determination
        </Button>
      </CommitBar>
    </Card>
  );
}

function ProngCard({
  prong,
  answer,
  basis,
  onAnswer,
  onBasis,
}: {
  prong: ManifestationProng;
  answer: Answer;
  basis: string;
  onAnswer: (v: Answer) => void;
  onBasis: (v: string) => void;
}) {
  const yesId = `${prong.id}-yes`;
  const noId = `${prong.id}-no`;
  return (
    <Card size="sm" className="gap-3 p-4">
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-label text-muted-foreground">
          Prong {prong.ordinal}
        </span>
      </div>
      <Heading variant="card" className="max-w-prose leading-relaxed">
        {prong.question}
      </Heading>
      <p className="max-w-prose text-label leading-relaxed text-muted-foreground">
        {prong.framing}
      </p>

      <div className="rounded-md border border-border bg-surface-sunk px-4 py-3">
        <SectionLabel>
          What the team is weighing
        </SectionLabel>
        <ul className="mt-2 space-y-1.5">
          {prong.evidence.map((e, i) => (
            <li key={i} className="flex gap-2 text-label leading-relaxed text-foreground">
              <span aria-hidden className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground" />
              <span>{e}</span>
            </li>
          ))}
        </ul>
      </div>

      <RadioGroup
        value={answer || undefined}
        onValueChange={(v) => onAnswer(v as Answer)}
        className="grid-cols-2 gap-3"
        name={prong.id}
        aria-label={`Prong ${prong.ordinal}: ${prong.question}`}
      >
        <ChoiceTile id={yesId} value="yes" checked={answer === "yes"} tone="yes">
          Yes — related to the disability
        </ChoiceTile>
        <ChoiceTile id={noId} value="no" checked={answer === "no"} tone="no">
          No — not related
        </ChoiceTile>
      </RadioGroup>

      <div>
        <SectionLabel
          as={Label}
          htmlFor={`${prong.id}-basis`}
          className="mb-1.5"
        >
          Team&apos;s basis
        </SectionLabel>
        <Textarea
          id={`${prong.id}-basis`}
          name={`${prong.id}-basis`}
          rows={3}
          value={basis}
          onChange={(e) => onBasis(e.target.value)}
          placeholder="Document the reasoning the team relied on for this prong."
          className="resize-none text-body leading-relaxed"
        />
      </div>
    </Card>
  );
}

function ChoiceTile({
  id,
  value,
  checked,
  tone,
  children,
}: {
  id: string;
  value: string;
  checked: boolean;
  tone: "yes" | "no";
  children: string;
}) {
  const Icon = tone === "yes" ? CheckCircle2 : XCircle;
  return (
    <Label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-body transition-colors",
        checked
          ? tone === "yes"
            ? "border-status-warning-border bg-status-warning-surface text-status-warning-fg"
            : "border-surface-accent-border bg-surface-accent text-foreground"
          : "border-border bg-card text-foreground hover:bg-surface-sunk",
      )}
    >
      <RadioGroupItem id={id} value={value} aria-label={children} />
      <Icon
        className={cn(
          "size-4 shrink-0",
          checked
            ? tone === "yes"
              ? "text-status-warning-fg"
              : "text-primary"
            : "text-muted-foreground",
        )}
        strokeWidth={1.75}
      />
      <span className="font-medium">{children}</span>
    </Label>
  );
}

function OutcomeLine({ outcome }: { outcome: "manifestation" | "not-manifestation" }) {
  const isManifestation = outcome === "manifestation";
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-md border px-4 py-3",
        isManifestation
          ? "border-status-warning-border bg-status-warning-surface"
          : "border-border bg-surface-sunk",
      )}
    >
      <CheckCircle2
        className={cn(
          "mt-0.5 size-4 shrink-0",
          isManifestation ? "text-status-warning-fg" : "text-muted-foreground",
        )}
        strokeWidth={1.75}
      />
      <div className="text-body leading-relaxed">
        <span className="font-medium text-foreground">
          {isManifestation
            ? "This conduct is a manifestation of Daniel's disability."
            : "This conduct is not a manifestation."}
        </span>{" "}
        <span className="text-muted-foreground">
          {isManifestation
            ? "The team returns Daniel to his placement and reviews the behavior plan; no disciplinary change of placement may proceed on this conduct."
            : "The team may apply the same disciplinary procedures used for students without disabilities, while continuing to provide services."}
        </span>
      </div>
    </div>
  );
}
