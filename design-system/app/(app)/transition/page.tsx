// /transition — the student is the protagonist. A main-rail surface: the main
// column carries Maya's interview (her voice, in left-accented quotes), the four
// postsecondary domains, and a four-year course-of-study table; the rail keeps a
// student snapshot, the meeting clock, and an expand-to-read CFR citation
// pinned. Chrome stays plain-language; the regulation text lives in a disclosure.

import Link from "next/link";
import {
  ArrowRight,
  Backpack,
  Bus,
  GraduationCap,
  Heart,
  Quote,
  Sparkles,
  Sun,
  UserRound,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Heading } from "@/components/ui/heading";
import { PersonName } from "@/components/ui/person-name";
import { Timestamp } from "@/components/ui/timestamp";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  transitionAnswers,
  transitionCitation,
  transitionCourseOfStudy,
  transitionDomains,
  transitionStudent,
  type TransitionAnswer,
  type TransitionDomain,
  type TransitionDomainKey,
} from "@/lib/sample/compliance-workflow";
import { SectionLabel } from "@/components/ui/section";

const DOMAIN_ICON: Record<TransitionDomainKey, typeof Backpack> = {
  employment: Backpack,
  education: GraduationCap,
  "independent-living": Bus,
  community: Sun,
};

export default function TransitionPage() {
  const s = transitionStudent;
  return (
    <Page>
      <PageHeader
        eyebrow="Transition planning"
        title={`${s.preferredName}'s plan, in her own words.`}
        description={`${s.preferredName} is ${s.age}. From this year onward, the plan is about where she's going. The interview shapes the goals; the goals shape the next four years of courses.`}
        actions={
          <Button asChild>
            <Link href="/composer/goal">
              Draft a goal from this
              <ArrowRight />
            </Link>
          </Button>
        }
      />
      <PageBody>
        <Columns preset="main-rail" className="[--rail-w:19rem]">
          <div className="space-y-8">
            <Interview />
            <Postsecondary />
            <CourseOfStudy />
          </div>
          <Rail>
            <StudentSnapshot />
            <RightsCard />
            <CitationDisclosure />
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}

function StudentSnapshot() {
  const s = transitionStudent;
  return (
    <Card size="sm" className="gap-0 p-0">
      <div className="flex items-center gap-3 px-4 py-4">
        <InitialsAvatar name={s.fullName} size="md" />
        <div className="min-w-0">
          <div className="text-body"><PersonName>{s.fullName}</PersonName></div>
          <div className="text-label text-muted-foreground">{s.grade}</div>
        </div>
      </div>
      <dl className="divide-y divide-border border-t border-border text-label">
        <SnapshotRow label="Setting" value={s.setting} />
        <SnapshotRow label="Case manager" value={s.caseManagerShortName} />
        <SnapshotRow label="Next meeting" value={<Timestamp variant="inline">{s.meetingDate}</Timestamp>} />
      </dl>
      <div className="border-t border-border px-4 py-3">
        <DeadlinePill label="Annual review" due={s.meetingDate} tone="warning" />
      </div>
    </Card>
  );
}

function SnapshotRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right text-foreground">{value}</dd>
    </div>
  );
}

function Interview() {
  return (
    <section>
      <SectionHeading
        title={`${transitionStudent.preferredName}'s interview`}
        sub="Conducted in person on Tuesday. The case manager typed; Maya reviewed and approved every answer."
      />
      <ol className="mt-4 space-y-3">
        {transitionAnswers.map((a) => (
          <li key={a.id}>
            <InterviewCard answer={a} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function InterviewCard({ answer }: { answer: TransitionAnswer }) {
  return (
    <Card size="sm" className="p-0">
      <div className="px-4 py-4">
        <p className="text-body font-medium text-foreground">{answer.prompt}</p>
        <blockquote className="mt-3 border-l-2 border-primary pl-4">
          <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
            <Quote className="size-3" strokeWidth={1.75} />
            {transitionStudent.preferredName} said
          </SectionLabel>
          <p className="mt-1 max-w-prose text-body leading-relaxed text-foreground">
            {answer.byStudent}
          </p>
        </blockquote>
        {answer.followUp ? (
          <p className="mt-3 flex max-w-prose items-start gap-1.5 text-label leading-relaxed text-muted-foreground">
            <Sparkles
              className="mt-0.5 size-3 shrink-0 text-primary"
              strokeWidth={1.75}
            />
            <span>
              <span className="font-medium text-foreground">Team follow-up — </span>
              {answer.followUp}
            </span>
          </p>
        ) : null}
      </div>
    </Card>
  );
}

function Postsecondary() {
  return (
    <section>
      <SectionHeading
        title="The four paths the plan covers"
        sub="One annual goal Maya helped draft for each, plus the support and partner that gets her there."
      />
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {transitionDomains.map((d) => (
          <DomainCard key={d.key} domain={d} />
        ))}
      </div>
    </section>
  );
}

function DomainCard({ domain }: { domain: TransitionDomain }) {
  const Icon = DOMAIN_ICON[domain.key];
  return (
    <Card size="sm" className="h-full gap-3 p-4">
      <header className="flex items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-accent text-primary">
          <Icon className="size-4" strokeWidth={1.75} />
        </span>
        <Heading variant="card">{domain.label}</Heading>
      </header>
      <p className="text-label leading-relaxed text-muted-foreground">{domain.blurb}</p>
      <div>
        <SectionLabel>
          Annual goal
        </SectionLabel>
        <p className="mt-1 text-body leading-relaxed text-foreground">{domain.goal}</p>
      </div>
      <dl className="mt-auto space-y-1 border-t border-border pt-3 text-label text-muted-foreground">
        <div className="flex gap-1.5">
          <dt className="shrink-0">Service —</dt>
          <dd className="text-foreground">{domain.service}</dd>
        </div>
        {domain.agency ? (
          <div className="flex gap-1.5">
            <dt className="shrink-0">Partner —</dt>
            <dd className="text-foreground">{domain.agency}</dd>
          </div>
        ) : null}
      </dl>
    </Card>
  );
}

function CourseOfStudy() {
  return (
    <section>
      <SectionHeading
        title="Course of study"
        sub="A rough four-year arc. It changes as Maya's interests change — that's the point."
      />
      <Card size="sm" className="mt-4 gap-0 p-0">
        {/* Table primitive wraps in overflow-x-auto; min-w keeps the Focus
            column from crushing below lg — it scrolls horizontally instead. */}
        <Table className="min-w-xl">
          <TableHeader>
            <TableRow>
              <TableHead className="px-4 text-label font-medium text-muted-foreground">
                Year
              </TableHead>
              <TableHead className="text-label font-medium text-muted-foreground">
                School year
              </TableHead>
              <TableHead className="px-4 text-label font-medium text-muted-foreground">
                Focus
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transitionCourseOfStudy.map((y) => (
              <TableRow key={y.grade} className={y.current ? "bg-surface-accent" : undefined}>
                <TableCell className="px-4 py-3">
                  <span className="inline-flex items-center gap-2">
                    {y.current ? (
                      <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                    ) : null}
                    <span
                      className={
                        "font-medium " +
                        (y.current ? "text-primary" : "text-foreground")
                      }
                    >
                      {y.grade}
                    </span>
                    {y.current ? (
                      <Badge
                        variant="outline"
                        tone="accent"
                        className="text-micro font-normal"
                      >
                        This year
                      </Badge>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell className="py-3">
                  <Num variant="meta">{y.schoolYear}</Num>
                </TableCell>
                <TableCell className="px-4 py-3 whitespace-normal text-body text-foreground">
                  {y.focus}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </section>
  );
}

function RightsCard() {
  return (
    <Card size="sm" tone="accent" className="gap-2 p-4">
      <SectionLabel tone="accent" className="inline-flex items-center gap-1.5">
        <Heart className="size-3" strokeWidth={1.75} />
        Maya&apos;s role grows from here
      </SectionLabel>
      <p className="text-label leading-relaxed text-foreground">
        Maya is invited to her own planning meetings now. At 17, the team talks
        with her about what changes at 18 — the rights that transfer to her, and
        her right to keep her family in the room.
      </p>
      <Link
        href="/family"
        className="inline-flex items-center gap-1 text-label font-medium text-primary"
      >
        Help Maya prepare
        <ArrowRight className="size-3" strokeWidth={2} />
      </Link>
    </Card>
  );
}

function CitationDisclosure() {
  return (
    <Card size="sm" className="gap-0 p-0">
      <Accordion type="single" collapsible>
        <AccordionItem value="cite" className="border-b-0">
          <AccordionTrigger className="px-4 py-3 text-label text-muted-foreground hover:no-underline">
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="size-3.5" strokeWidth={1.75} />
              Where does this requirement come from?
            </span>
          </AccordionTrigger>
          <AccordionContent className="px-4">
            <div className="font-mono text-micro text-muted-foreground">
              {transitionCitation.ref}
            </div>
            <p className="mt-1.5 font-mono text-label leading-relaxed text-foreground">
              {transitionCitation.text}
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}

function SectionHeading({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <Heading variant="section">{title}</Heading>
      <p className="mt-1 max-w-2xl text-body text-muted-foreground">{sub}</p>
    </div>
  );
}
