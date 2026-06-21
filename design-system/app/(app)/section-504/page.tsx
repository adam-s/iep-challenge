// /section-504 — the general-education cousin of the IEP composer. A single,
// calm column: a plan header, the concern it addresses, the major life
// activities affected, the accommodations list, and a review schedule. Lighter
// than an IEP — no specially designed instruction, no measurable goals — and the
// chrome says so. The "send for signature" verb sits at the foot of the surface
// that renders the whole plan above it (root rule: a binding verb only lives on a
// surface that shows the body). The 504-vs-IEP regulation note is a disclosure.
//
// Route is /section-504 (not /504) to avoid all-numeric route-segment gotchas.

import {
  CalendarClock,
  Check,
  Pencil,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { PersonName } from "@/components/ui/person-name";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Timestamp } from "@/components/ui/timestamp";
import {
  section504Citation,
  section504Plan,
  type Section504Accommodation,
} from "@/lib/sample/compliance-workflow";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

export default function Section504Page() {
  const p = section504Plan;
  return (
    <Page>
      <PageHeader
        eyebrow={`504 plan · ${p.shortName}`}
        title="Accommodations, on one page."
        description="A 504 plan stays focused: what's affected, what the classroom changes, and when the team checks back in. Lighter than an IEP — and still a plan."
        actions={
          <Button>
            <ShieldCheck />
            Send to family for signature
          </Button>
        }
      />
      <PageBody className="max-w-3xl">
        <PlanHeader />
        <ConcernCard />
        <ActivitiesCard />
        <AccommodationsCard />
        <ReviewCard />
        <CitationDisclosure />
      </PageBody>
    </Page>
  );
}

function PlanHeader() {
  const p = section504Plan;
  return (
    <Card size="sm" className="flex-row flex-wrap items-center gap-3 p-4">
      <InitialsAvatar name={p.fullName} size="md" />
      <div className="min-w-0">
        <div className="text-body"><PersonName>{p.fullName}</PersonName></div>
        <div className="text-label text-muted-foreground">
          {p.grade} · {p.building} ·{" "}
          <span className="font-mono">{p.caseNumber}</span>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <span className="text-label text-muted-foreground">
          Effective <Timestamp variant="inline">{p.effectiveFrom}</Timestamp>
        </span>
        <Badge variant="outline" tone="ok">
          Active
        </Badge>
      </div>
    </Card>
  );
}

function ConcernCard() {
  return (
    <SectionCard title="What this plan is for" onEdit>
      <p className="max-w-prose text-body leading-relaxed text-foreground">
        {section504Plan.primaryConcern}
      </p>
    </SectionCard>
  );
}

function ActivitiesCard() {
  return (
    <SectionCard
      title="Areas of life this affects"
      sub="Chosen from the major-life-activities list. The plan documents at least one."
    >
      <ul className="flex flex-wrap gap-2">
        {section504Plan.majorLifeActivities.map((a) => (
          <li key={a}>
            <Badge
              variant="outline"
              tone="accent"
              className="gap-1.5 text-body font-normal text-foreground"
            >
              <ShieldCheck className="text-primary" strokeWidth={1.75} />
              {a}
            </Badge>
          </li>
        ))}
        <li>
          <Button variant="outline" size="sm" className="border-dashed font-normal text-muted-foreground">
            <Plus />
            Add another
          </Button>
        </li>
      </ul>
    </SectionCard>
  );
}

function AccommodationsCard() {
  return (
    <Card size="sm" className="gap-0 p-0">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-4">
        <div>
          <Heading variant="card" as="h2">Accommodations</Heading>
          <p className="mt-0.5 text-label text-muted-foreground">
            What the classroom does — not what Rae has to do extra.
          </p>
        </div>
        <Button variant="outline" size="sm">
          <Plus />
          Add accommodation
        </Button>
      </header>
      <ul className="divide-y divide-border">
        {section504Plan.accommodations.map((a) => (
          <li key={a.id}>
            <AccommodationRow item={a} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AccommodationRow({ item }: { item: Section504Accommodation }) {
  return (
    <div className="flex items-start gap-3 px-4 py-4">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-status-ok-surface text-status-ok-fg">
        <Check className="size-3.5" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-body font-medium text-foreground">{item.label}</span>
          <span className="text-label text-muted-foreground">{item.where}</span>
        </div>
        <p className="mt-1 max-w-prose text-body leading-relaxed text-muted-foreground">
          {item.detail}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        className="shrink-0 text-muted-foreground"
        aria-label={`Edit ${item.label}`}
      >
        <Pencil className="size-3.5" strokeWidth={1.75} />
      </Button>
    </div>
  );
}

function ReviewCard() {
  const p = section504Plan;
  return (
    <Card size="sm" tone="accent" className="gap-2 p-4">
      <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
        <CalendarClock className="size-3" strokeWidth={1.75} />
        Review schedule
      </SectionLabel>
      <div className="text-body text-foreground">
        Annual review on <Timestamp variant="inline">{p.reviewOn}</Timestamp>
      </div>
      <p className="max-w-prose text-body leading-relaxed text-muted-foreground">
        {p.reviewNotes}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm">
          <Plus />
          Add interim check-in
        </Button>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          Request an early review
        </Button>
      </div>
    </Card>
  );
}

function CitationDisclosure() {
  return (
    <Card size="sm" className="gap-0 p-0">
      <Accordion type="single" collapsible>
        <AccordionItem value="cite" className="border-b-0">
          <AccordionTrigger className="px-4 py-3 text-label text-muted-foreground hover:no-underline">
            How is this different from an IEP?
          </AccordionTrigger>
          <AccordionContent className="px-4">
            <div className="font-mono text-micro text-muted-foreground">
              {section504Citation.ref}
            </div>
            <p className="mt-1.5 font-mono text-label leading-relaxed text-foreground">
              {section504Citation.text}
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}

function SectionCard({
  title,
  sub,
  onEdit,
  children,
}: {
  title: string;
  sub?: string;
  onEdit?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card size="sm" className="gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Heading variant="card" as="h2">{title}</Heading>
          {sub ? (
            <p className="mt-0.5 text-label text-muted-foreground">{sub}</p>
          ) : null}
        </div>
        {onEdit ? (
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            <Pencil className="size-3.5" strokeWidth={1.75} />
            Edit
          </Button>
        ) : null}
      </div>
      {children}
    </Card>
  );
}
