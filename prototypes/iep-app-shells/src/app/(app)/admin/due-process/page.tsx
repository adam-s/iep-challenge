// Due-process tracker — every open complaint / mediation / hearing with
// its statutory clock visible. Cards stack by urgency (days remaining
// ascending). Each card shows the building, the family/student, who's
// representing whom, the next step, and a "open log" CTA. A YTD-closed
// summary sits in the footer.
//
// Chrome stays plain-language (Open items, Closed this year). The
// regulation citations are tucked under one disclosure card at the
// bottom, surfaced verbatim.

import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  ChevronRight,
  CircleCheck,
  FileWarning,
  Gavel,
  HandHeart,
  Info,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  dueProcess,
  dueProcessSummary,
  type DueProcessItem,
} from "@/lib/sample-data";

const kindMeta: Record<
  DueProcessItem["kind"],
  { icon: typeof Gavel; label: string; tone: { bg: string; fg: string } }
> = {
  complaint: {
    icon: FileWarning,
    label: "State complaint",
    tone: { bg: "#fdf6ec", fg: "#8a6a2a" },
  },
  mediation: {
    icon: HandHeart,
    label: "Mediation",
    tone: { bg: "#eef0fb", fg: "var(--shell-accent)" },
  },
  hearing: {
    icon: Gavel,
    label: "Hearing scheduled",
    tone: { bg: "#fbeeea", fg: "#8a342a" },
  },
  "ifsp-dispute": {
    icon: Info,
    label: "Early-intervention dispute",
    tone: { bg: "#f4f4f7", fg: "var(--shell-muted)" },
  },
};

export default function DueProcessPage() {
  const sorted = [...dueProcess].sort(
    (a, b) => a.daysAllowed - a.daysOpen - (b.daysAllowed - b.daysOpen),
  );
  return (
    <div>
      <PageHeader
        eyebrow="District · Due process"
        title="Open items, with clocks."
        description="Every state complaint, mediation, and hearing with its statutory deadline visible. Sorted by days remaining."
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-6">
        <SummaryStrip />
        <ul className="mt-5 space-y-3">
          {sorted.map((d) => (
            <li key={d.id}>
              <ItemCard item={d} />
            </li>
          ))}
        </ul>
        <ClosedFooter />
        <RegulationDisclosure />
      </div>
    </div>
  );
}

function SummaryStrip() {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="grid grid-cols-2 md:grid-cols-3">
        <Cell
          label="Open items"
          value={String(dueProcessSummary.open)}
          tone="ink"
        />
        <Cell
          divided
          label="Approaching deadline"
          value={String(dueProcessSummary.approachingDeadline)}
          tone="warn"
          sub="< 14 days left"
        />
        <Cell
          divided
          label="Closed this year"
          value={String(dueProcessSummary.ytdClosed)}
          tone="good"
        />
      </div>
    </section>
  );
}

function Cell({
  label,
  value,
  sub,
  tone,
  divided,
}: {
  label: string;
  value: string;
  sub?: string;
  tone: "ink" | "good" | "warn";
  divided?: boolean;
}) {
  const color =
    tone === "good" ? "#1f6f44" : tone === "warn" ? "#8a342a" : "var(--shell-ink)";
  return (
    <div
      className="px-5 py-4"
      style={{
        borderLeft: divided ? "1px solid var(--shell-hairline)" : "none",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </div>
      <div
        className="mt-1 font-mono text-2xl font-semibold tabular-nums"
        style={{ color }}
      >
        {value}
      </div>
      {sub ? (
        <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
          {sub}
        </div>
      ) : null}
    </div>
  );
}

function ItemCard({ item }: { item: DueProcessItem }) {
  const meta = kindMeta[item.kind];
  const Icon = meta.icon;
  const remaining = item.daysAllowed - item.daysOpen;
  const pct = Math.min(100, Math.round((item.daysOpen / item.daysAllowed) * 100));
  const urgent = remaining < 14;
  const barColor = remaining < 7 ? "#c4564a" : urgent ? "#c4884a" : "var(--shell-accent)";
  return (
    <article
      className="rounded-lg border bg-white"
      style={{
        borderColor: urgent ? "rgba(196,86,74,0.32)" : "var(--shell-hairline)",
        background: urgent ? "#fdf8f6" : "#ffffff",
      }}
    >
      <div className="flex flex-col gap-3 px-5 py-4 md:flex-row md:gap-5 md:px-6">
        <div className="flex items-start gap-3 md:flex-1">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
            style={{ background: meta.tone.bg, color: meta.tone.fg }}
          >
            <Icon size={15} strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span
                className="text-[15px] font-semibold"
                style={{ color: "var(--shell-ink)" }}
              >
                {item.studentShortName}
              </span>
              <span
                className="font-mono text-[11px]"
                style={{ color: "var(--shell-muted)" }}
              >
                {item.caseNumber}
              </span>
              <span
                className="rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider"
                style={{
                  borderColor: meta.tone.bg,
                  background: meta.tone.bg,
                  color: meta.tone.fg,
                }}
              >
                {meta.label}
              </span>
            </div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
              {item.building} · Lead {item.internalLead}
              {item.representedBy ? ` · Represented by ${item.representedBy}` : ""}
            </div>
            <p
              className="mt-2 max-w-prose text-sm leading-relaxed"
              style={{ color: "var(--shell-ink)" }}
            >
              <span className="font-medium">Next step — </span>
              {item.nextStep}
            </p>
          </div>
        </div>
        <div className="md:w-56">
          <div className="flex items-baseline justify-between text-xs">
            <span style={{ color: "var(--shell-muted)" }}>Statutory clock</span>
            <span
              className="font-mono tabular-nums"
              style={{
                color: urgent ? "#8a342a" : "var(--shell-ink)",
              }}
            >
              {remaining} of {item.daysAllowed} d
            </span>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full"
            style={{ background: "#f4f4f7" }}
          >
            <div className="h-full" style={{ width: `${pct}%`, background: barColor }} />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border bg-white px-2 py-1 text-xs"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-ink)",
              }}
            >
              Open log
            </button>
            <button
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-white"
              style={{ background: urgent ? "#8a342a" : "var(--shell-accent)" }}
            >
              <AlarmClock size={11} strokeWidth={1.75} />
              {urgent ? "Take action" : "Brief team"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function ClosedFooter() {
  return (
    <Link
      href="#"
      className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-5 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-start gap-3">
        <CircleCheck
          size={15}
          strokeWidth={1.75}
          className="mt-0.5"
          style={{ color: "#1f6f44" }}
        />
        <div>
          <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            {dueProcessSummary.ytdClosed} items closed this year
          </div>
          <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
            Open the archive to see outcomes, time-to-resolution, and which buildings filed.
          </p>
        </div>
      </div>
      <span
        className="inline-flex items-center gap-1 text-xs font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        Archive
        <ArrowRight size={11} strokeWidth={2} />
      </span>
    </Link>
  );
}

function RegulationDisclosure() {
  return (
    <details
      className="group mt-6 rounded-md border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <summary
        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        <ChevronRight
          size={11}
          strokeWidth={1.75}
          className="transition-transform group-open:rotate-90"
        />
        Where do these clocks come from?
      </summary>
      <div
        className="border-t px-3 py-3 text-xs leading-relaxed"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="space-y-2" style={{ fontFamily: "var(--font-geist-mono)" }}>
          <p>
            <span style={{ color: "var(--shell-muted)" }}>34 CFR § 300.151 — </span>
            State complaint procedures: 60-day resolution window from receipt.
          </p>
          <p>
            <span style={{ color: "var(--shell-muted)" }}>34 CFR § 300.510 — </span>
            Resolution process for due-process complaints: 30-day window before
            hearing.
          </p>
          <p>
            <span style={{ color: "var(--shell-muted)" }}>34 CFR § 300.515 — </span>
            Hearing decisions: not later than 45 days after the resolution
            period (with permissible extensions).
          </p>
        </div>
      </div>
    </details>
  );
}
