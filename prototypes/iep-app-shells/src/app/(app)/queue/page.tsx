// Action queue — the one stream a case manager opens every morning. Each
// row is a decision, one click. Items source from every other surface
// (forms, monitoring, mail, composer) and bubble up here, sorted by
// urgency. The threshold motif from compositions/threshold-confirm
// shows up at the row level: signatures and ARDs get ceremony, pin/nudge
// stays quiet.

import Link from "next/link";
import {
  AlarmClock,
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
  Sparkles,
  Stethoscope,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { queueItems, type QueueItem, type QueueItemKind } from "@/lib/sample-data";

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
    <div>
      <PageHeader
        eyebrow="Workspace · Today"
        title="One stream. Pick the next thing."
        description="Everything that needs you, gathered. Signatures with ceremony; nudges quiet. Items return to their home surface when you commit."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <Inbox size={13} strokeWidth={1.75} />
            Triage rules
          </button>
        }
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-6">
        <DigestStrip
          counts={{
            today: today.length,
            week: thisWeek.length,
            soon: soon.length,
            watch: watch.length,
          }}
        />

        <Section title="Today" subtitle="These get the morning." items={today} accent />
        <Section title="This week" subtitle="Plan around them." items={thisWeek} />
        <Section title="Soon" subtitle="On the radar." items={soon} />
        <Section title="Watch" subtitle="No action yet — just pinned." items={watch} muted />

        <ClearFooter />
      </div>
    </div>
  );
}

function DigestStrip({
  counts,
}: {
  counts: { today: number; week: number; soon: number; watch: number };
}) {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="grid grid-cols-2 md:grid-cols-4">
        <DigestCell
          tone="today"
          label="Today"
          value={String(counts.today)}
          sub="Signatures, meeting prep, probes."
        />
        <DigestCell
          label="This week"
          value={String(counts.week)}
          sub="Drafts and consents."
        />
        <DigestCell
          label="Soon"
          value={String(counts.soon)}
          sub="Transition planning, progress notes."
        />
        <DigestCell
          label="Watch"
          value={String(counts.watch)}
          sub="Pinned for later."
          muted
        />
      </div>
    </section>
  );
}

function DigestCell({
  label,
  value,
  sub,
  tone,
  muted,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "today";
  muted?: boolean;
}) {
  const accent = tone === "today";
  return (
    <div
      className="border-b border-r px-5 py-4 last:border-r-0 md:border-b-0"
      style={{
        borderColor: "var(--shell-hairline)",
        background: accent ? "#fafaff" : "#ffffff",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{
          color: accent ? "var(--shell-accent)" : "var(--shell-muted)",
        }}
      >
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span
          className="font-mono text-2xl font-semibold tabular-nums"
          style={{
            color: muted ? "var(--shell-muted)" : "var(--shell-ink)",
          }}
        >
          {value}
        </span>
      </div>
      <p
        className="mt-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {sub}
      </p>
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
    <section className="mt-8">
      <header className="flex items-baseline justify-between">
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{
              fontSize: accent ? 22 : 16,
              color: accent ? "var(--shell-ink)" : muted ? "var(--shell-muted)" : "var(--shell-ink)",
            }}
          >
            {title}{" "}
            <span
              className="ml-1 font-mono text-sm"
              style={{ color: "var(--shell-muted)" }}
            >
              ({items.length})
            </span>
          </h2>
          <p className="mt-0.5 text-sm" style={{ color: "var(--shell-muted)" }}>
            {subtitle}
          </p>
        </div>
      </header>
      <ol
        className="mt-3 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {items.map((item, i) => (
          <li
            key={item.id}
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <QueueRow item={item} ceremony={accent && (item.kind === "signature" || item.kind === "meeting")} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function QueueRow({ item, ceremony }: { item: QueueItem; ceremony?: boolean }) {
  const Icon = kindIcon[item.kind] ?? Sparkles;
  return (
    <div
      className="px-4 py-3.5 md:px-5"
      style={{ background: ceremony ? "#fafaff" : "transparent" }}
    >
      <div className="flex items-start gap-3 md:gap-4">
      <div
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
        style={{
          background: ceremony ? "#eef0fb" : "#f4f4f7",
          color: ceremony ? "var(--shell-accent)" : "var(--shell-ink)",
        }}
      >
        <Icon size={15} strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span
            className="rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            {kindLabel[item.kind]}
          </span>
          <h3
            className="text-[15px] font-medium leading-snug"
            style={{ color: "var(--shell-ink)" }}
          >
            {item.title}
          </h3>
          {item.caseNumber !== "—" ? (
            <span
              className="font-mono text-[11px]"
              style={{ color: "var(--shell-muted)" }}
            >
              {item.caseNumber}
            </span>
          ) : null}
        </div>
        {item.context ? (
          <p
            className="mt-0.5 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {item.context}
          </p>
        ) : null}
        <div
          className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <span className="inline-flex items-center gap-1">
            <AlarmClock size={11} strokeWidth={1.75} />
            <span style={{ color: ceremony ? "#a4423a" : "var(--shell-ink)" }}>
              {item.due}
            </span>
          </span>
          <span>·</span>
          <span>{item.origin}</span>
        </div>
      </div>
      <div className="hidden shrink-0 items-center gap-2 md:flex">
        <button
          className="rounded-md border px-2 py-1.5 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          Snooze
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white"
          style={{ background: ceremony ? "var(--shell-accent)" : "var(--shell-ink)" }}
        >
          {item.cta}
          <ArrowRight size={11} strokeWidth={2} />
        </button>
      </div>
      </div>
      {/* Mobile actions row — stacked below */}
      <div className="mt-3 flex items-center gap-2 md:hidden">
        <button
          className="rounded-md border px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
        >
          Snooze
        </button>
        <button
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white"
          style={{ background: ceremony ? "var(--shell-accent)" : "var(--shell-ink)" }}
        >
          {item.cta}
          <ArrowRight size={11} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

function ClearFooter() {
  return (
    <footer
      className="mt-10 flex items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span className="inline-flex items-center gap-2">
        <CheckCircle2 size={13} strokeWidth={1.75} style={{ color: "#1f6f44" }} />
        When the queue is empty at noon, the day's plan is on track.
      </span>
      <Link
        href="/calendar"
        className="inline-flex items-center gap-1 font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        Plan the rest of the week
        <ArrowRight size={11} strokeWidth={2} />
      </Link>
      <Link
        href="/monitoring"
        className="inline-flex items-center gap-1 font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        <PlusCircle size={11} strokeWidth={1.75} />
        Add an item manually
      </Link>
    </footer>
  );
}
