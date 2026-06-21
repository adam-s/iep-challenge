import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { Pane, Panes } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PersonName } from "@/components/ui/person-name";
import { Row } from "@/components/ui/row";
import { Button } from "@/components/ui/button";
import { Timestamp } from "@/components/ui/timestamp";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { StateRibbon } from "@/components/ui/state-ribbon";
import { Timeline } from "@/components/ui/timeline";
import { SectionLabel } from "@/components/ui/section";
import { cn } from "@/lib/utils";
import { Heading } from "@/components/ui/heading";

// Split view — a persistent caseload list beside a detail pane. The classic
// mailbox shape: the rail of names stays put while the room on the right
// reframes. Server-rendered selection via ?id= keeps the surface SSR-clean.
type Student = {
  id: string;
  name: string;
  grade: string;
  plan: string;
  deadline: { label: string; due: string; tone: "neutral" | "warning" | "alarm" };
  state: string;
  about: string;
};

const students: Student[] = [
  {
    id: "alex-r",
    name: "Alex Rivera",
    grade: "3",
    plan: "IEP · specific learning disability",
    deadline: { label: "Annual review", due: "Thu May 14", tone: "warning" },
    state: "draft",
    about:
      "Reading-fluency goal trending up against the aim line. Annual review meeting is Thursday; two goal drafts are open for team comment.",
  },
  {
    id: "maya-s",
    name: "Maya Singh",
    grade: "5",
    plan: "IEP · speech-language impairment",
    deadline: { label: "Re-evaluation due", due: "Jun 02", tone: "neutral" },
    state: "active",
    about:
      "Three-year re-evaluation window opens next month. Speech-language services on track; family prefers updates by email in Punjabi.",
  },
  {
    id: "noah-c",
    name: "Noah Carter",
    grade: "2",
    plan: "IEP · other health impairment",
    deadline: { label: "Consent overdue", due: "8 days late", tone: "alarm" },
    state: "consent",
    about:
      "Initial evaluation cannot proceed until signed consent is on file. Parent reached by phone Tuesday; packet re-sent in their preferred channel.",
  },
  {
    id: "lena-t",
    name: "Lena Torres",
    grade: "4",
    plan: "504 plan",
    deadline: { label: "Plan review", due: "Sep 09", tone: "neutral" },
    state: "active",
    about:
      "Accommodations plan steady. Next periodic review in the fall; no open action items this cycle.",
  },
];

const ribbonSteps = [
  { state: "consent", label: "Consent" },
  { state: "draft", label: "Draft" },
  { state: "active", label: "Active" },
  {
    state: "review",
    label: "Annual review",
    kind: "terminal-success" as const,
  },
];

export default async function SplitViewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const selected =
    students.find((s) => s.id === sp.id) ?? students[0];

  return (
    <Panes cols="lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* List rail */}
      <Pane border>
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Link
            href="/compositions"
            className="inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} />
            Compositions
          </Link>
        </div>
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          <Search
            className="size-3.5 text-muted-foreground"
            strokeWidth={1.75}
          />
          <input
            type="text"
            placeholder="Find a student"
            className="flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="sticky top-0 z-10 bg-surface-sunk px-4 py-1 backdrop-blur-sm">
          <SectionLabel>Caseload · Lincoln Elementary</SectionLabel>
        </div>
        <ul>
          {students.map((s) => {
            const active = s.id === selected.id;
            return (
              <li key={s.id}>
                <Row asChild active={active} className="items-start">
                  <Link href={`/compositions/split-view?id=${s.id}`}>
                  <InitialsAvatar name={s.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <PersonName truncate className="text-body">
                        {s.name}
                      </PersonName>
                      <Timestamp>{s.deadline.due}</Timestamp>
                    </div>
                    <div className="mt-0.5 truncate text-label text-muted-foreground">
                      {s.deadline.label}
                    </div>
                  </div>
                  </Link>
                </Row>
              </li>
            );
          })}
        </ul>
      </Pane>

      {/* Detail */}
      <Pane>
        <article className="px-8 py-8">
          <SectionLabel tone="accent">
            Composition · Split view
          </SectionLabel>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <InitialsAvatar name={selected.name} size="lg" />
              <div>
                <Heading variant="page">
                  {selected.name}
                </Heading>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-body text-muted-foreground">
                  <Badge variant="secondary" className="font-normal">
                    Grade {selected.grade}
                  </Badge>
                  <span>{selected.plan}</span>
                </div>
              </div>
            </div>
            <DeadlinePill
              label={selected.deadline.label}
              due={selected.deadline.due}
              tone={selected.deadline.tone}
            />
          </div>

          <p className="mt-4 max-w-2xl text-body leading-relaxed text-foreground">
            {selected.about}
          </p>
          <p className="mt-2 max-w-2xl text-label leading-relaxed text-muted-foreground">
            The rail on the left stays put — a corridor of names — while this
            room reframes. Pick another student to see the detail follow.
          </p>

          <div className="mt-8 max-w-3xl space-y-8">
            <section>
              <SectionLabel className="mb-3">
                Where this plan stands
              </SectionLabel>
              <Card className="gap-0 p-4">
                <StateRibbon steps={ribbonSteps} current={selected.state} />
              </Card>
            </section>

            <section>
              <SectionLabel className="mb-3">
                Recent activity
              </SectionLabel>
              <Timeline
                entries={[
                  {
                    id: "1",
                    title: `Goal draft shared for ${selected.name.split(" ")[0]}`,
                    detail: "Reading fluency — aim raised to 70 wpm",
                    when: "2h ago",
                    tone: "info",
                  },
                  {
                    id: "2",
                    title: "Service log signed",
                    detail: "Resource room · week of May 5",
                    when: "Yesterday",
                    tone: "ok",
                  },
                  {
                    id: "3",
                    title: "Meeting notice sent to family",
                    detail: "Annual review · Thu May 14, 3:30 pm",
                    when: "May 7",
                  },
                ]}
              />
            </section>

            <div className="flex gap-2">
              <Button size="sm">Open plan</Button>
              <Button variant="outline" size="sm">
                Message family
              </Button>
            </div>
          </div>
        </article>
      </Pane>
    </Panes>
  );
}
