// /manifestation — a §300.530(e) two-prong manifestation determination. A
// main-rail surface: the main column carries the discipline context (why this
// review is happening), then the two-prong determination form (the client
// island that gates the binding verb); the rail keeps the case snapshot, the
// statutory meeting clock, and the CFR disclosure pinned. The lifecycle ribbon
// sits under the header so the team always sees where in the process they are.
//
// Designed fresh from the two-prong standard — there is no prototype source.

import {
  AlertTriangle,
  ArrowDown,
  Layers,
  ShieldOff,
} from "lucide-react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { StateRibbon, type RibbonBranch } from "@/components/ui/state-ribbon";
import { Timestamp } from "@/components/ui/timestamp";
import { canPerform } from "@/lib/personas";
import { getViewerPersona } from "@/lib/viewer";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import {
  clockTone,
  manifestationCase,
  manifestationCitation,
  type ManifestationDisciplineFlag,
} from "@/lib/sample/compliance-workflow";
import { DeterminationForm } from "./determination-form";
import { SectionLabel } from "@/components/ui/section";

const FLAG_ICON: Record<ManifestationDisciplineFlag["id"], LucideIcon> = {
  "over-ten-days": Layers,
  pattern: AlertTriangle,
  "special-circumstance": ShieldOff,
};

const RIBBON_STEPS = [
  { state: "triggered", label: "Triggered" },
  { state: "scheduled", label: "Meeting scheduled" },
  { state: "in_review", label: "In review" },
  {
    state: "determined",
    label: "Determination",
    kind: "terminal-neutral" as const,
  },
];

// Where the determination can land — the two §300.530(e) outcomes plus the
// procedural off-ramp, each toned so the team sees the whole shape of the review
// before they record it. "Manifestation" is the protective outcome (placement
// holds); "Not a manifestation" lets the discipline proceed.
const MANIFESTATION_BRANCHES: RibbonBranch[] = [
  {
    state: "manifestation",
    label: "Manifestation — placement holds",
    kind: "terminal-success",
    detail: "A yes on either prong: the conduct is a manifestation and no disciplinary change of placement proceeds.",
  },
  {
    state: "not_manifestation",
    label: "Not a manifestation — discipline proceeds",
    kind: "terminal-neutral",
    detail: "Both prongs no: the usual disciplinary procedures apply, with services continuing.",
  },
  {
    state: "meeting_waived",
    label: "Review waived by agreement",
    kind: "terminal-neutral",
    detail: "The parent and district agree in writing to waive the meeting — rare, and documented.",
  },
];

export default async function ManifestationPage() {
  const c = manifestationCase;
  const persona = await getViewerPersona();
  // The review is led by the IEP team; the team members who maintain the plan
  // record the determination. The binding verb lives on the form below (it
  // renders both prong answers + bases before committing), so this is a Link to
  // it, never a commit on the ribbon.
  const ownsDetermination = canPerform(persona, "plan.edit");

  return (
    <Page>
      <PageHeader
        eyebrow={`Manifestation review · ${c.studentShortName}`}
        title="Was this conduct part of the disability — or a gap in the plan?"
        description="Before a disciplinary removal can change a student's placement, the team answers two questions. A yes to either means the conduct is a manifestation, and the placement holds."
      />
      <PageBody>
        <Card size="sm" className="mb-6 p-4">
          <StateRibbon
            steps={RIBBON_STEPS}
            current="in_review"
            branches={MANIFESTATION_BRANCHES}
            nextAction={{
              title: ownsDetermination
                ? "Answer both prongs and record the determination."
                : "Record the manifestation determination",
              owner: "the IEP team",
              mine: ownsDetermination,
              detail: ownsDetermination
                ? "Weigh the evidence under each prong, document the basis, then record the outcome below."
                : "The team is weighing the evidence under each prong.",
              action: ownsDetermination ? (
                <Button size="sm" asChild>
                  <Link href="#determination">
                    Go to the determination
                    <ArrowDown strokeWidth={1.75} />
                  </Link>
                </Button>
              ) : undefined,
            }}
          />
        </Card>

        <Columns preset="main-rail" className="[--rail-w:19rem]">
          <div className="space-y-6">
            <DisciplineContext />
            <div id="determination" className="scroll-mt-6">
              <Heading variant="section">
                The two-prong determination
              </Heading>
              <p className="mt-1 max-w-2xl text-body text-muted-foreground">
                Weigh the evidence under each question, answer it, and document
                the team&apos;s basis. The determination can&apos;t be recorded
                until both prongs are answered and both bases are written.
              </p>
              <div className="mt-4">
                <DeterminationForm prongs={c.prongs} />
              </div>
            </div>
          </div>
          <Rail>
            <CaseSnapshot />
            <CitationDisclosure />
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}

function DisciplineContext() {
  const c = manifestationCase;
  return (
    <Card size="sm" className="gap-0 p-0">
      <div className="border-b border-border px-4 py-4">
        <SectionLabel>
          The conduct under review
        </SectionLabel>
        <p className="mt-1.5 max-w-prose text-body leading-relaxed text-foreground">
          {c.incidentSummary}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
          <span>
            Incident <Timestamp variant="inline" className="text-foreground">{c.incidentDate}</Timestamp>
          </span>
          <span>·</span>
          <span>
            Proposed removal{" "}
            <span className="font-mono text-foreground">{c.removalDays} days</span>
          </span>
        </div>
      </div>
      <ul className="divide-y divide-border">
        {c.disciplineFlags.map((f) => (
          <li key={f.id}>
            <FlagRow flag={f} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function FlagRow({ flag }: { flag: ManifestationDisciplineFlag }) {
  const Icon = FLAG_ICON[flag.id];
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span
        className={cn(
          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md",
          flag.active
            ? "bg-status-warning-surface text-status-warning-fg"
            : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-3.5" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              "text-body font-medium",
              flag.active ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {flag.label}
          </span>
          <span
            className={cn(
              "text-micro font-medium uppercase tracking-[0.12em]",
              flag.active ? "text-status-warning-fg" : "text-muted-foreground",
            )}
          >
            {flag.active ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="mt-0.5 max-w-prose text-label leading-relaxed text-muted-foreground">
          {flag.detail}
        </p>
      </div>
    </div>
  );
}

function CaseSnapshot() {
  const c = manifestationCase;
  return (
    <Card size="sm" className="gap-0 p-0">
      <div className="flex items-center gap-3 px-4 py-4">
        <InitialsAvatar name={c.studentFullName} size="md" />
        <div className="min-w-0">
          <div className="text-body font-medium text-foreground">
            {c.studentFullName}
          </div>
          <div className="text-label text-muted-foreground">{c.grade}</div>
        </div>
      </div>
      <dl className="divide-y divide-border border-t border-border text-label">
        <SnapshotRow label="Building" value={c.building} />
        <SnapshotRow label="Case" value={c.caseNumber} mono />
      </dl>
      <div className="border-t border-border px-4 py-3">
        <SectionLabel>
          Statutory clock
        </SectionLabel>
        <div className="mt-2">
          <DeadlinePill
            label="Meeting by"
            due={`${c.meetingBy} · ${c.meetingDaysRemaining} day left`}
            tone={clockTone(c.meetingDaysRemaining)}
          />
        </div>
        <p className="mt-2 text-label leading-relaxed text-muted-foreground">
          The review must happen within 10 school days of the decision to change
          placement.
        </p>
      </div>
    </Card>
  );
}

function SnapshotRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={cn("text-right text-foreground", mono && "font-mono")}>
        {value}
      </dd>
    </div>
  );
}

function CitationDisclosure() {
  return (
    <Card size="sm" className="gap-0 p-0">
      <Accordion type="single" collapsible>
        <AccordionItem value="cite" className="border-b-0">
          <AccordionTrigger className="px-4 py-3 text-label text-muted-foreground hover:no-underline">
            Where do the two prongs come from?
          </AccordionTrigger>
          <AccordionContent className="px-4">
            <div className="font-mono text-micro text-muted-foreground">
              {manifestationCitation.ref}
            </div>
            <p className="mt-1.5 font-mono text-label leading-relaxed text-foreground">
              {manifestationCitation.text}
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}
