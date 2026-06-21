// Family home — the courtyard. A warm greeting, the child header, and the few
// things that actually need the parent's attention up front (pending
// permissions, the next meeting), then the calm, plain-language story of how
// Alex is doing: goals, services, and a "why is this in the plan?" disclosure
// where the only verbatim regulation text lives. Recent messages close it out.
//
// Full-width via Page + Columns(main-rail): the day-to-day story flows in the
// main column; the rail keeps the two action cards (permissions, next meeting)
// in view while the main column scrolls. Three-tier taxonomy enforced — chrome
// is conversational; citations live inside the disclosure Accordion only.

import Link from "next/link";
import {
  ArrowRight,
  CalendarHeart,
  CheckCircle2,
  CircleDashed,
  Clock,
  FileSignature,
  Info,
  MessagesSquare,
  Sparkles,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Timestamp } from "@/components/ui/timestamp";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  familyChild,
  familyConsents,
  familyDisclosures,
  familyGoals,
  familyMessages,
  familyNextMeeting,
  familyServices,
  type GoalProgress,
  type PlainGoal,
} from "@/lib/sample/family";
import { SectionLabel } from "@/components/ui/section";

const PROGRESS: Record<
  GoalProgress,
  { label: string; icon: typeof CheckCircle2; tone: BadgeTone }
> = {
  "on-track": { label: "On track", icon: CheckCircle2, tone: "ok" },
  watching: { label: "Watching", icon: Clock, tone: "warning" },
  adjusting: { label: "Adjusting", icon: Info, tone: "overdue" },
  starting: { label: "Just getting started", icon: Sparkles, tone: "neutral" },
};

export default function FamilyHomePage() {
  const pending = familyConsents.filter((c) => !c.signed);

  return (
    <Page>
      <PageBody>
        {/* Greeting */}
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Heading variant="page">
            Hi, {familyChild.parentShortName}.
          </Heading>
          <span className="text-body text-muted-foreground">
            Here’s how {familyChild.shortName} is doing.
          </span>
        </div>

        {/* Child header */}
        <Card className="mt-6">
          <div className="flex flex-col gap-4 px-6 sm:flex-row sm:items-start sm:gap-4">
            <InitialsAvatar
              initials={familyChild.initials}
              name={familyChild.fullName}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <Heading variant="section">
                  {familyChild.fullName}
                </Heading>
                <span className="text-body text-muted-foreground">
                  {familyChild.grade} · {familyChild.school}
                </span>
              </div>
              <p className="mt-2 max-w-2xl text-body leading-relaxed text-foreground">
                {familyChild.planSummary}
              </p>
              <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-label">
                <Fact label="Plan in effect since" value={<Timestamp variant="inline">{familyChild.planEffectiveDate}</Timestamp>} />
                <Fact label="Next yearly check-in" value={<Timestamp variant="inline">{familyChild.planAnnualReview}</Timestamp>} />
                <Fact label="Case manager" value={familyChild.caseManagerFull} />
              </dl>
            </div>
          </div>
        </Card>

        <Columns preset="main-rail" className="mt-6 [--rail-w:21rem]">
          {/* Main column — the story of how Alex is doing */}
          <div className="space-y-8">
            {/* Goals */}
            <section>
              <SectionHead
                title={`What ${familyChild.shortName} is working on`}
                sub="Four goals from this year's plan, in plain language."
              />
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {familyGoals.map((g) => (
                  <GoalCard key={g.id} goal={g} />
                ))}
              </div>
            </section>

            {/* Services */}
            <section>
              <SectionHead
                title={`The support ${familyChild.shortName} gets, week to week`}
                sub="What's in the plan, in everyday language. Schedules can shift — your case manager will tell you when they do."
              />
              <Card className="mt-4 py-0">
                <ul className="divide-y divide-border">
                  {familyServices.map((s) => (
                    <li
                      key={s.label}
                      className="flex flex-col gap-1 px-6 py-4 md:flex-row md:items-baseline md:justify-between md:gap-8"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-body font-medium text-foreground">
                          {s.label}
                        </div>
                        <div className="text-label text-muted-foreground">
                          {s.where}
                        </div>
                      </div>
                      <div className="text-body text-foreground md:max-w-xs md:text-right">
                        {s.schedule}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>

            {/* Disclosures — the ONLY place verbatim regulation text appears */}
            <section>
              <SectionHead
                title="Why is this in the plan?"
                sub="The school is required to give you this in writing. The full regulation is here too, in case you'd like to read it."
              />
              <Card className="mt-4 px-6 py-2">
                <Accordion type="single" collapsible>
                  {familyDisclosures.map((d) => (
                    <AccordionItem key={d.id} value={d.id}>
                      <AccordionTrigger>{d.plainText}</AccordionTrigger>
                      <AccordionContent>
                        <div className="rounded-md border border-border bg-surface-sunk px-4 py-3">
                          <div className="font-mono text-micro text-muted-foreground">
                            {d.citation.title}
                          </div>
                          <p className="mt-1 font-mono text-label leading-relaxed text-foreground">
                            {d.citation.body}
                          </p>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </Card>
            </section>

            {/* Recent messages */}
            <section>
              <div className="flex items-baseline justify-between gap-3">
                <SectionHead title="Recent messages" />
                <Link
                  href="/family"
                  className="inline-flex items-center gap-1 text-body font-medium text-primary hover:underline"
                >
                  Open inbox <ArrowRight className="size-3.5" strokeWidth={2} />
                </Link>
              </div>
              <Card className="mt-4 py-0">
                <ul className="divide-y divide-border">
                  {familyMessages.map((m) => (
                    <li key={m.id} className="flex gap-3 px-6 py-4">
                      <InitialsAvatar name={m.fromName} size="sm" muted />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="text-body font-medium text-foreground">
                            {m.fromName}
                          </span>
                          <Timestamp>{m.when}</Timestamp>
                        </div>
                        <div className="text-label text-muted-foreground">
                          {m.fromRole}
                        </div>
                        <p className="mt-1 text-body leading-relaxed text-foreground">
                          {m.preview}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          </div>

          {/* Rail — the two things that need attention, kept in view */}
          <Rail>
            <Card tone="accent">
              <div className="px-6">
                <Eyebrow icon={FileSignature} accent>
                  Pending permissions
                </Eyebrow>
                <div className="mt-2 text-title font-semibold tracking-tight text-foreground">
                  {pending.length === 1 ? "1 to read" : `${pending.length} to read`}
                </div>
                <p className="mt-0.5 text-label text-muted-foreground">
                  No surprises — short, plain-language asks.
                </p>
                <ul className="mt-4 space-y-2">
                  {pending.map((c) => (
                    <li key={c.id} className="flex items-start gap-2 text-body text-foreground">
                      <CircleDashed
                        className="mt-1 size-3.5 shrink-0 text-primary"
                        strokeWidth={2}
                      />
                      <span className="leading-snug">{c.title}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild size="sm" className="mt-4 w-full">
                  <Link href="/family/consents">
                    Open permissions
                    <ArrowRight className="size-3.5" strokeWidth={2} />
                  </Link>
                </Button>
              </div>
            </Card>

            <Card>
              <div className="px-6">
                <Eyebrow icon={CalendarHeart}>Next meeting</Eyebrow>
                <div className="mt-2 text-body font-semibold leading-snug text-foreground">
                  {familyNextMeeting.title}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-label text-muted-foreground">
                  <Clock className="size-3.5 shrink-0" strokeWidth={1.75} />
                  <Timestamp variant="inline">{familyNextMeeting.when}</Timestamp>
                </div>
                <p className="mt-3 text-label leading-relaxed text-muted-foreground">
                  {familyNextMeeting.blurb}
                </p>
                <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                  <Link href="/family/meeting-prep">
                    Prepare with me
                    <ArrowRight className="size-3.5" strokeWidth={2} />
                  </Link>
                </Button>
              </div>
            </Card>

            <Card>
              <div className="px-6">
                <Eyebrow icon={MessagesSquare}>A note</Eyebrow>
                <p className="mt-2 text-label leading-relaxed text-muted-foreground">
                  {familyChild.caseManagerShortName} reads everything you send,
                  usually within a school day. Nothing here is a test — ask
                  anything.
                </p>
              </div>
            </Card>
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <SectionLabel as="dt">
        {label}
      </SectionLabel>
      <dd className="mt-0.5 text-body text-foreground">{value}</dd>
    </div>
  );
}

function SectionHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <header>
      <Heading variant="section">
        {title}
      </Heading>
      {sub ? (
        <p className="mt-1 max-w-2xl text-body text-muted-foreground">{sub}</p>
      ) : null}
    </header>
  );
}

function Eyebrow({
  icon: Icon,
  accent,
  children,
}: {
  icon: typeof FileSignature;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <SectionLabel
      tone={accent ? "accent" : "muted"}
      className="inline-flex items-center gap-1.5"
    >
      <Icon className="size-3.5" strokeWidth={1.75} />
      {children}
    </SectionLabel>
  );
}

function GoalCard({ goal }: { goal: PlainGoal }) {
  const meta = PROGRESS[goal.progress];
  return (
    <Card>
      <div className="space-y-3 px-6">
        <div className="flex items-center justify-between gap-3">
          <SectionLabel>
            {goal.area}
          </SectionLabel>
          <Badge variant="outline" tone={meta.tone}>
            <meta.icon className="size-3" strokeWidth={2} />
            {meta.label}
          </Badge>
        </div>
        <p className="text-body font-medium leading-snug text-foreground">
          {goal.oneLine}
        </p>
        <p className="text-body leading-relaxed text-muted-foreground">
          <span className="text-foreground">This week — </span>
          {goal.thisWeek}
        </p>
        <p className="text-label italic leading-relaxed text-muted-foreground">
          {goal.evidence}
        </p>
      </div>
    </Card>
  );
}
