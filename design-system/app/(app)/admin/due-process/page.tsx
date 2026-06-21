// /admin/due-process — every open state complaint, mediation, and hearing with
// its statutory clock visible. A single column sorted by urgency (fewest days
// remaining first). Each row is the same atomic card: a kind icon, the student
// and case, a status badge, a DeadlinePill whose tone is derived from days
// remaining (never invented here), and the next step. A summary strip up top
// and a closed-this-year footer bracket the list; the clock citations live in a
// disclosure.

import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  FileWarning,
  Gavel,
  Handshake,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import {
  clockTone,
  dueProcess,
  dueProcessCitations,
  dueProcessSummary,
  type DueProcessItem,
  type DueProcessKind,
  type DueProcessStatus,
} from "@/lib/sample/compliance-workflow";

const KIND: Record<DueProcessKind, { icon: LucideIcon; label: string }> = {
  complaint: { icon: FileWarning, label: "State complaint" },
  mediation: { icon: Handshake, label: "Mediation" },
  hearing: { icon: Gavel, label: "Hearing" },
};

const STATUS_LABEL: Record<DueProcessStatus, string> = {
  intake: "Intake",
  "resolution-period": "Resolution period",
  "in-mediation": "In mediation",
  "hearing-scheduled": "Hearing scheduled",
};

export default function DueProcessPage() {
  const sorted = [...dueProcess].sort(
    (a, b) => a.daysAllowed - a.daysOpen - (b.daysAllowed - b.daysOpen),
  );
  return (
    <Page>
      <PageHeader
        eyebrow="District · Due process"
        title="Open items, with their clocks."
        description="Every state complaint, mediation, and hearing with its statutory deadline visible. Sorted by days remaining — the tightest clock is first."
      />
      <PageBody className="max-w-5xl">
        <SummaryStrip />
        <ul className="space-y-3">
          {sorted.map((d) => (
            <li key={d.id}>
              <ItemCard item={d} />
            </li>
          ))}
        </ul>
        <ClosedFooter />
        <CitationDisclosure />
      </PageBody>
    </Page>
  );
}

function SummaryStrip() {
  const s = dueProcessSummary;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <StatCard label="Open items" value={s.open} />
      <StatCard label="Approaching deadline" value={s.approachingDeadline} sub="Under 14 days left" tone="warning" />
      <StatCard label="Closed this year" value={s.ytdClosed} tone="ok" />
      <StatCard label="Median to resolve" value={s.medianDaysToResolution} sub="days" />
    </div>
  );
}

function ItemCard({ item }: { item: DueProcessItem }) {
  const meta = KIND[item.kind];
  const Icon = meta.icon;
  const remaining = item.daysAllowed - item.daysOpen;
  const tone = clockTone(remaining);
  const urgent = tone === "alarm";
  return (
    <Card
      size="sm"
      tone={urgent ? "overdue" : "default"}
      className="gap-0 p-0"
    >
      <div className="flex flex-col gap-4 px-4 py-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md",
              urgent
                ? "bg-status-overdue-surface text-status-overdue-fg"
                : "bg-surface-accent text-primary",
            )}
          >
            <Icon className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <span className="text-body font-semibold text-foreground">
                {item.studentShortName}
              </span>
              <span className="font-mono text-label text-muted-foreground">
                {item.caseNumber}
              </span>
              <Badge variant="outline" className="font-normal text-muted-foreground">
                {meta.label}
              </Badge>
            </div>
            <div className="mt-1 text-label text-muted-foreground">
              {item.building} · Lead {item.internalLead}
              {item.representedBy ? ` · ${item.representedBy}` : ""}
            </div>
            <p className="mt-2 max-w-prose text-body leading-relaxed text-foreground">
              <span className="font-medium">Next step — </span>
              {item.nextStep}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
          <DeadlinePill
            label={`${remaining} of ${item.daysAllowed} days`}
            tone={tone}
          />
          <Badge
            variant="outline"
            tone={urgent ? "overdue" : "none"}
            className={cn("font-normal", !urgent && "text-muted-foreground")}
          >
            {STATUS_LABEL[item.status]}
          </Badge>
          <Button
            variant={urgent ? "default" : "outline"}
            size="sm"
            asChild
            className="mt-1"
          >
            <Link href={`/admin/due-process/${item.id}`}>
              Open the log
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ClosedFooter() {
  return (
    <Card size="sm" className="flex-row flex-wrap items-center justify-between gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-status-ok-surface text-status-ok-fg">
          <CircleCheck className="size-3.5" strokeWidth={1.75} />
        </span>
        <div>
          <div className="text-body font-medium text-foreground">
            {dueProcessSummary.ytdClosed} items closed this year
          </div>
          <p className="mt-0.5 text-label text-muted-foreground">
            Open the archive for outcomes, time-to-resolution, and which
            buildings filed.
          </p>
        </div>
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link href="/admin/due-process/archive">
          Archive
          <ArrowRight />
        </Link>
      </Button>
    </Card>
  );
}

function CitationDisclosure() {
  return (
    <Card size="sm" className="gap-0 p-0">
      <Accordion type="single" collapsible>
        <AccordionItem value="cite" className="border-b-0">
          <AccordionTrigger className="px-4 py-3 text-label text-muted-foreground hover:no-underline">
            Where do these clocks come from?
          </AccordionTrigger>
          <AccordionContent className="px-4">
            <div className="space-y-2">
              {dueProcessCitations.map((c) => (
                <div key={c.ref}>
                  <div className="font-mono text-micro text-muted-foreground">
                    {c.ref}
                  </div>
                  <p className="mt-1 font-mono text-label leading-relaxed text-foreground">
                    {c.text}
                  </p>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}
