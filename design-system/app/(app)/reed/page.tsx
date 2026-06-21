import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  Plus,
  RefreshCcw,
  ScrollText,
  Send,
} from "lucide-react";
import { Page, PageHeader, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { PersonName } from "@/components/ui/person-name";
import { Badge } from "@/components/ui/badge";
import { Timestamp } from "@/components/ui/timestamp";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { SectionLabel } from "@/components/ui/section";
import { cn } from "@/lib/utils";
import { DataReview } from "./_components/data-review";
import {
  reedCitation,
  reedGaps,
  reedStudent,
  reedTimeline,
  type ConsentMilestone,
} from "@/lib/sample/eval-workflow";

const ROOMS = [
  { id: "review", n: 1, title: "What we already have", aside: "Review of existing data" },
  { id: "gaps", n: 2, title: "What we still need", aside: "Data gaps and new assessments" },
  { id: "consent", n: 3, title: "Timeline and consent", aside: "What the family is asked for" },
];

export default function ReedPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Re-evaluation · Scoping"
        title="What we already know, and what we still need to find out."
        description="Before any new testing, the team reviews the data on file, names the gaps, and asks the family for consent. This is where the scope of the re-evaluation is decided."
        actions={
          <Button asChild>
            <Link href="#consent">
              <Send strokeWidth={1.75} />
              Open consent to read and send
            </Link>
          </Button>
        }
      />
      <PageBody>
        <ContextStrip />

        <Columns preset="rail-main" className="mt-6 [--nav-w:13rem]">
          <Rail>
            <SectionNav />
          </Rail>

          <div className="space-y-8">
            <Room room={ROOMS[0]}>
              <DataReview />
            </Room>

            <Room room={ROOMS[1]}>
              <GapsCard />
            </Room>

            <Room room={ROOMS[2]}>
              <ConsentTimeline />
            </Room>

            <RegulationDisclosure />
          </div>
        </Columns>
      </PageBody>
    </Page>
  );
}

function ContextStrip() {
  return (
    <Card size="sm" className="flex-row flex-wrap items-center gap-x-5 gap-y-2 px-4">
      <span className="inline-flex items-center gap-2 text-body text-muted-foreground">
        <RefreshCcw className="size-3.5" strokeWidth={1.75} />
        Three-year cycle ·{" "}
        <PersonName>{reedStudent.fullName}</PersonName>
      </span>
      <span className="hidden h-4 w-px bg-border md:block" />
      <span className="text-label text-muted-foreground">
        Last evaluation{" "}
        <Timestamp variant="inline" className="text-foreground">{reedStudent.lastEvaluation}</Timestamp>
      </span>
      <span className="hidden h-4 w-px bg-border md:block" />
      <span className="text-label text-muted-foreground">
        Next plan year{" "}
        <span className="text-foreground">{reedStudent.nextPlanYear}</span>
      </span>
      <Badge
        variant="outline"
        tone="info"
        className="ml-auto gap-1.5 font-normal"
      >
        <ClipboardCheck className="size-3" strokeWidth={1.75} />
        Team draft · open
      </Badge>
    </Card>
  );
}

function SectionNav() {
  return (
    <nav className="space-y-1">
      <SectionLabel className="px-3 pb-1">The three rooms</SectionLabel>
      {ROOMS.map((r) => (
        <Link
          key={r.id}
          href={`#${r.id}`}
          className="flex items-start gap-3 rounded-md px-3 py-2 hover:bg-muted"
        >
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-surface-accent-border bg-surface-accent text-micro font-medium text-primary">
            {r.n}
          </span>
          <span className="min-w-0">
            <span className="block text-label font-medium text-foreground">
              {r.title}
            </span>
            <span className="block text-micro text-muted-foreground">
              {r.aside}
            </span>
          </span>
        </Link>
      ))}
    </nav>
  );
}

function Room({
  room,
  children,
}: {
  room: (typeof ROOMS)[number];
  children: React.ReactNode;
}) {
  return (
    <section id={room.id} className="scroll-mt-24">
      <header className="flex items-baseline gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-label font-semibold text-primary-foreground">
          {room.n}
        </span>
        <div>
          <Heading variant="section">
            {room.title}
          </Heading>
          <div className="text-label text-muted-foreground">{room.aside}</div>
        </div>
      </header>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function GapsCard() {
  const totalMinutes = reedGaps.reduce((acc, g) => acc + g.estMinutes, 0);
  return (
    <Card className="gap-0 p-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <Heading variant="card">
            {reedGaps.length} new assessments proposed
          </Heading>
          <p className="text-label text-muted-foreground">
            About {Math.round(totalMinutes / 60)} hours of student and family time.
          </p>
        </div>
        <Button variant="outline" size="sm">
          <Plus strokeWidth={1.75} />
          Add an assessment
        </Button>
      </header>
      <ul className="divide-y divide-border">
        {reedGaps.map((g) => (
          <li key={g.id} className="px-4 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="text-body font-medium text-foreground">
                {g.area}
              </span>
              <span className="font-mono text-label text-muted-foreground">
                {g.estMinutes} min · {g.byWhom}
              </span>
            </div>
            <p className="mt-1 max-w-prose text-label leading-relaxed text-muted-foreground">
              {g.whatToAssess}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const MILESTONE_ICON: Record<ConsentMilestone["kind"], typeof Send> = {
  consent: Send,
  window: Clock,
  meeting: CalendarCheck,
};

const MILESTONE_TONE: Record<ConsentMilestone["kind"], string> = {
  consent: "text-primary",
  window: "text-status-warning-fg",
  meeting: "text-status-ok-fg",
};

function ConsentTimeline() {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      {reedTimeline.map((m) => {
        const Icon = MILESTONE_ICON[m.kind];
        return (
          <Card key={m.id} size="sm" className="gap-2 px-4">
            <div className="flex items-center justify-between">
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-md bg-muted",
                  MILESTONE_TONE[m.kind],
                )}
              >
                <Icon className="size-4" strokeWidth={1.75} />
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-micro text-muted-foreground">
                <Clock className="size-3" strokeWidth={1.75} />
                <Timestamp variant="inline">{m.date}</Timestamp>
              </span>
            </div>
            <Heading variant="card" as="h4" className="mt-1 leading-snug">
              {m.title}
            </Heading>
            <p className="text-label leading-relaxed text-muted-foreground">
              {m.detail}
            </p>
            {m.kind === "consent" ? (
              <Button variant="outline" size="sm" className="mt-1 self-start" asChild>
                <Link href="/composer/consent">
                  Open consent
                  <ArrowRight strokeWidth={1.75} />
                </Link>
              </Button>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}

function RegulationDisclosure() {
  return (
    <Card size="sm" className="px-4">
      <Accordion type="single" collapsible>
        <AccordionItem value="cite" className="border-none">
          <AccordionTrigger className="py-1 text-label font-normal text-muted-foreground hover:no-underline hover:text-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ScrollText className="size-3.5" strokeWidth={1.75} />
              Why is this step required?
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="rounded-md border border-border bg-surface-sunk px-3 py-2">
              <div className="font-mono text-micro text-muted-foreground">
                {reedCitation.title}
              </div>
              <p className="mt-1.5 font-mono text-label leading-relaxed text-foreground">
                {reedCitation.body}
              </p>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}
