import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Layers,
  ScrollText,
  Target,
} from "lucide-react";
import { Page, PageHeader, PageBody } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkline } from "@/components/ui/sparkline";
import { MeterBar } from "@/components/ui/meter-bar";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { HypothesisCard } from "./_components/hypothesis-card";
import {
  fbaCitation,
  fbaLayerMeta,
  fbaPatterns,
  fbaPlan,
  fbaReplacements,
  fbaStudent,
  type FbaLayer,
} from "@/lib/sample/eval-workflow";
import { Num } from "@/components/ui/num";

const ROOMS = [
  { n: 1, title: "What the data shows", aside: "Antecedent patterns" },
  { n: 2, title: "Why we think it happens", aside: "Function hypothesis" },
  { n: 3, title: "What we'll teach and do instead", aside: "Replacement behaviors and plan" },
];

export default function FbaPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Functional behavior assessment"
        title="From behavior log to plan, in one read."
        description="The patterns the team sees in the behavior log, the function the team thinks is most likely, and the replacement behaviors and supports we'll teach."
        actions={
          <Button>
            Promote to a behavior plan
            <ArrowRight strokeWidth={1.75} />
          </Button>
        }
      />
      <PageBody>
        <nav className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Link
            href="/log/behavior"
            className="inline-flex items-center gap-1 hover:underline"
          >
            <ArrowLeft className="size-3" strokeWidth={1.75} />
            Behavior log
          </Link>
          <span>·</span>
          <span className="text-foreground">
            {fbaStudent.shortName} · functional assessment
          </span>
        </nav>

        <Room room={ROOMS[0]}>
          <PatternList />
        </Room>

        <Room room={ROOMS[1]}>
          <HypothesisCard />
        </Room>

        <Room room={ROOMS[2]}>
          <div className="space-y-3">
            <ReplacementsCard />
            <PlanLayers />
          </div>
        </Room>

        <RegulationDisclosure />
      </PageBody>
    </Page>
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
    <section>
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

function PatternList() {
  const total = fbaPatterns.reduce((acc, p) => acc + p.count, 0);
  return (
    <Card className="gap-0 p-0">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <Heading variant="card">
          {fbaPatterns.length} recurring triggers
        </Heading>
        <span className="text-label text-muted-foreground">
          From {fbaStudent.trimesterIncidents} logged incidents this trimester
        </span>
      </header>
      <ul className="divide-y divide-border">
        {fbaPatterns.map((p) => (
          <li
            key={p.id}
            className="grid grid-cols-1 gap-x-6 gap-y-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_10rem] md:items-center"
          >
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-3 md:justify-start">
                <span className="text-body font-medium text-foreground">
                  {p.trigger}
                </span>
                <Num className="text-body text-foreground md:hidden">
                  {p.count}
                </Num>
              </div>
              <p className="mt-0.5 text-label text-muted-foreground">
                Most common outcome: {p.topConsequence}
              </p>
              <MeterBar
                value={p.count}
                max={total}
                status="ok"
                className="mt-2"
              />
            </div>
            <div className="flex items-center justify-between gap-3 md:flex-col md:items-end md:gap-1">
              <Sparkline data={p.trend} width={120} height={32} />
              <Num variant="meta" className="hidden md:block">
                {p.count} incidents
              </Num>
            </div>
          </li>
        ))}
      </ul>
      <div className="border-t border-border px-4 py-3">
        <Link
          href="/log/behavior"
          className="inline-flex items-center gap-1 text-label font-medium text-primary hover:underline"
        >
          Open the behavior log for source incidents
          <ChevronRight className="size-3.5" strokeWidth={1.75} />
        </Link>
      </div>
    </Card>
  );
}

function ReplacementsCard() {
  return (
    <Card className="gap-0 p-0">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Target className="size-3.5 text-primary" strokeWidth={1.75} />
        <Heading variant="card">
          Replacement behaviors to teach
        </Heading>
      </header>
      <ul className="divide-y divide-border">
        {fbaReplacements.map((r) => (
          <li key={r.id} className="px-4 py-4">
            <div className="text-body font-medium leading-snug text-foreground">
              {r.request}
            </div>
            <p className="mt-1 text-body leading-relaxed text-muted-foreground">
              <span className="text-foreground">How — </span>
              {r.how}
            </p>
            <p className="mt-1 text-label text-muted-foreground">
              Owner: {r.who}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PlanLayers() {
  return (
    <Card className="gap-0 p-0">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Layers className="size-3.5 text-primary" strokeWidth={1.75} />
        <Heading variant="card">
          Intervention plan · four layers
        </Heading>
      </header>
      <ul className="divide-y divide-border">
        {fbaPlan.map((i) => (
          <li
            key={i.id}
            className="grid grid-cols-1 gap-x-4 gap-y-2 px-4 py-4 md:grid-cols-[8rem_minmax(0,1fr)] md:items-start"
          >
            <LayerChip layer={i.layer} />
            <div>
              <div className="text-body font-medium leading-snug text-foreground">
                {i.label}
              </div>
              <p className="mt-1 text-body leading-relaxed text-muted-foreground">
                {i.detail}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LayerChip({ layer }: { layer: FbaLayer }) {
  const m = fbaLayerMeta[layer];
  return (
    <Badge
      variant="outline"
      className={cn("self-start text-micro font-medium uppercase tracking-[0.12em]", m.tone)}
    >
      {m.label}
    </Badge>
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
              When is a functional behavior assessment required?
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="rounded-md border border-border bg-surface-sunk px-3 py-2">
              <div className="font-mono text-micro text-muted-foreground">
                {fbaCitation.title}
              </div>
              <p className="mt-1.5 font-mono text-label leading-relaxed text-foreground">
                {fbaCitation.body}
              </p>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}
