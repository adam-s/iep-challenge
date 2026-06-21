import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileCheck,
  FileEdit,
  GitBranch,
  Inbox,
  Mail,
  PenLine,
  PlusCircle,
  Stethoscope,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { Heading } from "@/components/ui/heading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Timestamp } from "@/components/ui/timestamp";
import { cn } from "@/lib/utils";
import { queueItems, type QueueItem, type QueueItemKind } from "@/lib/sample/queue";

const kindIcon: Record<QueueItemKind, LucideIcon> = {
  signature: FileCheck,
  "probe-due": Stethoscope,
  meeting: CalendarClock,
  "draft-review": FileEdit,
  "consent-pending": Mail,
  "data-gap": GitBranch,
  "service-makeup": Timer,
  transition: PenLine,
};

const kindLabel: Record<QueueItemKind, string> = {
  signature: "Signature",
  "probe-due": "Probe",
  meeting: "Meeting",
  "draft-review": "Draft review",
  "consent-pending": "Consent",
  "data-gap": "Data gap",
  "service-makeup": "Service",
  transition: "Transition",
};

export default function QueuePage() {
  const today = queueItems.filter((q) => q.urgency === "today");
  const thisWeek = queueItems.filter((q) => q.urgency === "this-week");
  const soon = queueItems.filter((q) => q.urgency === "soon");
  const watch = queueItems.filter((q) => q.urgency === "watch");

  return (
    <Page>
      <PageHeader
        eyebrow="Workspace · Today"
        title="One stream. Pick the next thing."
        description="Everything that needs you, gathered. Signatures with ceremony; nudges quiet. Items return to their home surface when you commit."
        actions={
          <Button variant="outline">
            <Inbox />
            Triage rules
          </Button>
        }
      />
      <PageBody>
        <DigestStrip
          counts={{ today: today.length, week: thisWeek.length, soon: soon.length, watch: watch.length }}
        />
        <Section title="Today" subtitle="These get the morning." items={today} accent />
        <Section title="This week" subtitle="Plan around them." items={thisWeek} />
        <Section title="Soon" subtitle="On the radar." items={soon} />
        <Section title="Watch" subtitle="No action yet — just pinned." items={watch} muted />
        <ClearFooter />
      </PageBody>
    </Page>
  );
}

function DigestStrip({
  counts,
}: {
  counts: { today: number; week: number; soon: number; watch: number };
}) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <StatCard accent label="Today" value={counts.today} sub="Signatures, meeting prep, probes." />
      <StatCard label="This week" value={counts.week} sub="Drafts and consents." />
      <StatCard label="Soon" value={counts.soon} sub="Transition planning, progress notes." />
      <StatCard label="Watch" value={counts.watch} sub="Pinned for later." tone="muted" />
    </div>
  );
}

function Section({
  title,
  subtitle,
  items,
  accent,
  muted,
}: {
  title: string;
  subtitle: string;
  items: QueueItem[];
  accent?: boolean;
  muted?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <header>
        <Heading variant="section" className={muted ? "text-muted-foreground" : undefined}>
          {title} <span className="ml-1 font-mono text-body text-muted-foreground">({items.length})</span>
        </Heading>
        <p className="mt-0.5 text-body text-muted-foreground">{subtitle}</p>
      </header>
      <Card className="mt-3 gap-0 divide-y divide-border overflow-hidden p-0">
        {items.map((item) => (
          <QueueRow
            key={item.id}
            item={item}
            ceremony={accent && (item.kind === "signature" || item.kind === "meeting")}
          />
        ))}
      </Card>
    </section>
  );
}

function QueueRow({ item, ceremony }: { item: QueueItem; ceremony?: boolean }) {
  const Icon = kindIcon[item.kind];
  return (
    <div className={cn("flex items-start gap-4 px-4 py-3", ceremony && "bg-surface-accent")}>
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md",
          ceremony ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        <Icon className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <Badge variant="outline">
            {kindLabel[item.kind]}
          </Badge>
          <Heading variant="card" className="leading-snug">{item.title}</Heading>
          {item.caseNumber !== "—" ? (
            <span className="font-mono text-label text-muted-foreground">{item.caseNumber}</span>
          ) : null}
        </div>
        {item.context ? (
          <p className="mt-0.5 max-w-prose text-body leading-relaxed text-muted-foreground">
            {item.context}
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-label text-muted-foreground">
          <span>{item.origin}</span>
          <Timestamp className="ml-auto">{item.due}</Timestamp>
        </div>
      </div>
      <div className="hidden shrink-0 items-center gap-2 md:flex">
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          Snooze
        </Button>
        <Button size="sm">
          {item.cta}
          <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

function ClearFooter() {
  return (
    <Card className="flex flex-row flex-wrap items-center justify-between gap-3 p-4 text-label text-muted-foreground">
      <span className="inline-flex items-center gap-2">
        <CheckCircle2 className="size-3.5 text-status-ok-fg" strokeWidth={1.75} />
        When the queue is empty at noon, the day&apos;s plan is on track.
      </span>
      <div className="flex items-center gap-4">
        <Link href="/calendar" className="inline-flex items-center gap-1 font-medium text-primary">
          Plan the rest of the week <ArrowRight className="size-3" strokeWidth={2} />
        </Link>
        <Link href="/monitoring" className="inline-flex items-center gap-1 font-medium text-primary">
          <PlusCircle className="size-3" strokeWidth={1.75} />
          Add an item manually
        </Link>
      </div>
    </Card>
  );
}
