// Cumulative file timeline — the student's complete history as a
// vertical timeline. Year buckets group events; each event has a kind
// icon, date, who, title, optional detail, optional document. Filter
// chips at the top narrow the view by event type. This is the
// forensic-replay surface: scroll back to see what the plan looked
// like at any past date.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarCheck,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileCheck,
  FilePenLine,
  FileText,
  Mail,
  RefreshCcw,
  Repeat,
  ScrollText,
  Send,
  SquareArrowOutUpRight,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { cumulativeFile, type FileEvent, type FileEventKind } from "@/lib/sample-data";

const kindMeta: Record<
  FileEventKind,
  { Icon: typeof Calendar; label: string; tint: { bg: string; fg: string } }
> = {
  "plan-signed": { Icon: FileCheck, label: "Plan signed", tint: { bg: "rgba(58,142,96,0.12)", fg: "#1f6f44" } },
  "plan-drafted": { Icon: FilePenLine, label: "Plan drafted", tint: { bg: "#eef0fb", fg: "var(--shell-accent)" } },
  "eval-completed": { Icon: ClipboardCheck, label: "Evaluation", tint: { bg: "#f0eff8", fg: "#4a3a72" } },
  "eval-consent": { Icon: ClipboardCheck, label: "Eval consent", tint: { bg: "#f0eff8", fg: "#4a3a72" } },
  "reeval-due": { Icon: RefreshCcw, label: "Re-eval due", tint: { bg: "#fbf4ec", fg: "#8a6a2a" } },
  "notice-sent": { Icon: Mail, label: "Notice sent", tint: { bg: "#eef0fb", fg: "var(--shell-accent)" } },
  "consent-signed": { Icon: FileCheck, label: "Consent signed", tint: { bg: "rgba(58,142,96,0.12)", fg: "#1f6f44" } },
  "meeting-held": { Icon: CalendarCheck, label: "Meeting", tint: { bg: "#eef1ef", fg: "#3a5a4a" } },
  amendment: { Icon: FilePenLine, label: "Amendment", tint: { bg: "#fbf4ec", fg: "#8a6a2a" } },
  transfer: { Icon: Send, label: "Transfer", tint: { bg: "#f4f4f7", fg: "var(--shell-muted)" } },
  "service-change": { Icon: Repeat, label: "Service change", tint: { bg: "#eef0fb", fg: "var(--shell-accent)" } },
  "evaluation-report": { Icon: FileText, label: "Eval report", tint: { bg: "#f0eff8", fg: "#4a3a72" } },
};

const filters: { key: FileEventKind | "all"; label: string; count?: number }[] = [
  { key: "all", label: "Everything", count: cumulativeFile.length },
  { key: "plan-signed", label: "Plans" },
  { key: "evaluation-report", label: "Evaluations" },
  { key: "notice-sent", label: "Notices" },
  { key: "consent-signed", label: "Signatures" },
  { key: "meeting-held", label: "Meetings" },
];

export default function CumulativeFilePage() {
  const grouped = groupByYear(cumulativeFile);
  return (
    <div>
      <PageHeader
        eyebrow="Alex Rivera · Cumulative file"
        title="Every page of Alex's plan, in time."
        description="Plans, evaluations, signatures, notices, meetings. Scroll back to see what the plan looked like on any past day."
        actions={
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              <Download size={13} strokeWidth={1.75} />
              Download archive
            </button>
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              <ScrollText size={13} strokeWidth={1.75} />
              Open the plan as it is today
            </button>
          </div>
        }
      />
      <div className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-6">
        <Crumbs />
        <FilterChips />
        <ol className="mt-6 space-y-8">
          {grouped.map(({ year, events }) => (
            <li key={year}>
              <YearGroup year={year} events={events} />
            </li>
          ))}
        </ol>
        <ArchiveFooter />
      </div>
    </div>
  );
}

function Crumbs() {
  return (
    <nav
      className="mb-3 flex items-center gap-1.5 text-sm"
      style={{ color: "var(--shell-muted)" }}
    >
      <Link
        href="/students/alex-r"
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        Alex R.
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>Cumulative file</span>
    </nav>
  );
}

function FilterChips() {
  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-lg border bg-white px-3 py-2.5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      {filters.map((f, i) => (
        <button
          key={f.key}
          className="rounded-full px-3 py-1 text-xs"
          style={{
            background: i === 0 ? "var(--shell-accent)" : "transparent",
            color: i === 0 ? "#fff" : "var(--shell-ink)",
            border: i === 0 ? "none" : "1px solid var(--shell-hairline)",
          }}
        >
          {f.label}
          {f.count ? (
            <span
              className="ml-1.5 font-mono"
              style={{
                color: i === 0 ? "rgba(255,255,255,0.8)" : "var(--shell-muted)",
              }}
            >
              {f.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

function groupByYear(events: FileEvent[]): { year: number; events: FileEvent[] }[] {
  const map = new Map<number, FileEvent[]>();
  for (const e of events) {
    const year = Number(e.at.slice(0, 4));
    if (!map.has(year)) map.set(year, []);
    map.get(year)!.push(e);
  }
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, evs]) => ({ year, events: evs.sort((a, b) => (a.at > b.at ? -1 : 1)) }));
}

function YearGroup({ year, events }: { year: number; events: FileEvent[] }) {
  return (
    <section>
      <div
        className="sticky top-0 z-10 -mx-1 mb-3 inline-flex items-baseline gap-3 px-1 py-1"
        style={{ background: "var(--shell-canvas)" }}
      >
        <div
          className="font-mono text-sm font-semibold"
          style={{ color: "var(--shell-ink)" }}
        >
          {year}
        </div>
        <div
          className="text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          {events.length} {events.length === 1 ? "event" : "events"}
        </div>
        <div
          className="ml-2 h-px flex-1 self-center"
          style={{ background: "var(--shell-hairline)" }}
        />
      </div>
      <ul className="relative space-y-3 pl-7">
        <span
          aria-hidden
          className="absolute left-3 top-0 h-full w-px"
          style={{ background: "var(--shell-hairline)" }}
        />
        {events.map((e) => (
          <li key={e.id}>
            <EventCard event={e} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function EventCard({ event }: { event: FileEvent }) {
  const meta = kindMeta[event.kind];
  const Icon = meta.Icon;
  return (
    <article className="relative">
      <span
        aria-hidden
        className="absolute -left-[18px] top-3 flex h-5 w-5 items-center justify-center rounded-full ring-2"
        style={{
          background: meta.tint.bg,
          color: meta.tint.fg,
          // @ts-expect-error ring color via CSS custom prop
          "--tw-ring-color": "var(--shell-canvas)",
        }}
      >
        <Icon size={11} strokeWidth={2} />
      </span>
      <div
        className="rounded-lg border bg-white p-4"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span
              className="font-mono text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              {formatDay(event.at)}
            </span>
            <span
              className="rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider"
              style={{
                borderColor: meta.tint.bg,
                background: meta.tint.bg,
                color: meta.tint.fg,
              }}
            >
              {meta.label}
            </span>
            <span className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
              by {event.by}
            </span>
          </div>
          {event.documentLabel ? (
            <Link
              href="#"
              className="inline-flex items-center gap-1 text-xs font-medium"
              style={{ color: "var(--shell-accent)" }}
            >
              {event.documentLabel}
              <SquareArrowOutUpRight size={11} strokeWidth={2} />
            </Link>
          ) : null}
        </div>
        <h3
          className="mt-1 text-[15px] font-semibold leading-snug"
          style={{ color: "var(--shell-ink)" }}
        >
          {event.title}
        </h3>
        {event.detail ? (
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {event.detail}
          </p>
        ) : null}
        {event.signed ? (
          <div
            className="mt-2 inline-flex items-center gap-1 text-[11px]"
            style={{ color: "#1f6f44" }}
          >
            <FileCheck size={11} strokeWidth={1.75} />
            Signed on file
          </div>
        ) : null}
      </div>
    </article>
  );
}

function formatDay(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function ArchiveFooter() {
  return (
    <div
      className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span>
        Showing 13 events across two school years. Pre-2024 records live in the
        district archive.
      </span>
      <Link
        href="#"
        className="inline-flex items-center gap-1 font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        Open the archive
        <ChevronRight size={11} strokeWidth={2} />
      </Link>
      <Link
        href="/compositions/master-detail-drawer"
        className="inline-flex items-center gap-1 font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        Compare plan at two dates
        <ArrowRight size={11} strokeWidth={2} />
      </Link>
    </div>
  );
}
