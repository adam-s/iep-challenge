// REED workshop — the meeting that scopes a re-evaluation. Three
// rooms: existing data (still-valid / supplement / outdated), data
// gaps the team has named, and the timeline + parent consent
// required to run the new assessments. The plain-language label is
// "What we already know, and what we still need to find out."
// "REED" appears as a muted aside, not as the surface label.

import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  RefreshCcw,
  ScrollText,
  Send,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  reedExistingData,
  reedGaps,
  reedTimeline,
  type ExistingDataItem,
} from "@/lib/sample-data";

export default function ReedPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Re-evaluation · Scoping"
        title="What we already know, and what we still need to find out."
        description="Before any new testing, the team reviews the data already on file. This is the meeting where the scope of the re-evaluation gets decided — and where the family is asked for consent."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Send size={13} strokeWidth={1.75} />
            Send consent to family
            <ArrowRight size={12} strokeWidth={2} />
          </button>
        }
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-6">
        <ContextStrip />

        <Room
          number="1"
          title="What we already have"
          aside="Review of existing evaluation data"
        >
          <ExistingDataTable />
        </Room>

        <Room
          number="2"
          title="What we still need to find out"
          aside="Data gaps + new assessments"
        >
          <GapsList />
        </Room>

        <Room
          number="3"
          title="Timeline + parent consent"
        >
          <TimelineCard />
        </Room>

        <RegulationDisclosure />
      </div>
    </div>
  );
}

function ContextStrip() {
  return (
    <section
      className="flex flex-wrap items-center gap-4 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span className="inline-flex items-center gap-1.5">
        <RefreshCcw size={12} strokeWidth={1.75} />
        Three-year cycle ·{" "}
        <span style={{ color: "var(--shell-ink)" }}>Alex Rivera</span>
      </span>
      <span>·</span>
      <span>
        Last evaluation{" "}
        <span style={{ color: "var(--shell-ink)" }}>Jun 19, 2024</span>
      </span>
      <span>·</span>
      <span>
        Next plan year starts{" "}
        <span style={{ color: "var(--shell-ink)" }}>Sep 2026</span>
      </span>
      <span className="ml-auto inline-flex items-center gap-1.5">
        <ClipboardCheck size={12} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
        Team draft · open
      </span>
    </section>
  );
}

function Room({
  number,
  title,
  aside,
  children,
}: {
  number: string;
  title: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <header className="flex items-baseline gap-3">
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          style={{ background: "var(--shell-accent)", color: "#fff" }}
        >
          {number}
        </span>
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 20, color: "var(--shell-ink)", letterSpacing: -0.2 }}
          >
            {title}
          </h2>
          {aside ? (
            <div
              className="font-mono text-[11px]"
              style={{ color: "var(--shell-muted)" }}
            >
              {aside}
            </div>
          ) : null}
        </div>
      </header>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ExistingDataTable() {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <ul className="divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
        {reedExistingData.map((d) => (
          <li key={d.id}>
            <DataRow item={d} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function DataRow({ item }: { item: ExistingDataItem }) {
  return (
    <div className="grid grid-cols-1 gap-2 px-5 py-4 md:grid-cols-[minmax(0,1fr)_220px] md:items-start md:gap-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span
            className="text-[15px] font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {item.source}
          </span>
          <span
            className="rounded-md border px-1.5 py-0.5 text-[10px] uppercase tracking-wider"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            {item.area}
          </span>
          <span
            className="font-mono text-[11px]"
            style={{ color: "var(--shell-muted)" }}
          >
            {item.capturedOn} · by {item.by}
          </span>
        </div>
        {item.note ? (
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {item.note}
          </p>
        ) : null}
      </div>
      <JudgmentPicker value={item.judgment} />
    </div>
  );
}

function JudgmentPicker({ value }: { value: ExistingDataItem["judgment"] }) {
  const options: { key: ExistingDataItem["judgment"]; label: string; Icon: typeof CheckCircle2 }[] = [
    { key: "still-valid", label: "Still valid", Icon: CheckCircle2 },
    { key: "supplement", label: "Supplement", Icon: RefreshCcw },
    { key: "outdated", label: "Replace", Icon: Trash2 },
  ];
  return (
    <div className="grid grid-cols-3 gap-1">
      {options.map((o) => {
        const on = o.key === value;
        const tint =
          o.key === "still-valid"
            ? "#1f6f44"
            : o.key === "supplement"
              ? "#8a6a2a"
              : "#8a342a";
        return (
          <button
            key={o.key}
            className="inline-flex flex-col items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[11px]"
            style={{
              borderColor: on ? tint : "var(--shell-hairline)",
              background: on ? `${tint}14` : "#ffffff",
              color: on ? tint : "var(--shell-muted)",
              fontWeight: on ? 500 : 400,
            }}
          >
            <o.Icon size={12} strokeWidth={1.75} />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function GapsList() {
  const totalMinutes = reedGaps.reduce((acc, g) => acc + g.estMinutes, 0);
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h3
            className="text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {reedGaps.length} new assessments proposed
          </h3>
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            About {Math.round(totalMinutes / 60)} hours of student + family time.
          </p>
        </div>
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          + Add an assessment
        </button>
      </header>
      <ul className="divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
        {reedGaps.map((g) => (
          <li key={g.id} className="px-5 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span
                className="text-[15px] font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {g.area}
              </span>
              <span
                className="font-mono text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {g.estMinutes} min · {g.byWhom}
              </span>
            </div>
            <p
              className="mt-1 max-w-prose text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {g.whatToAssess}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TimelineCard() {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "rgba(94,106,210,0.32)", background: "#fafaff" }}
    >
      <ul className="divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
        <li className="flex items-start gap-3 px-5 py-4">
          <Send
            size={14}
            strokeWidth={1.75}
            className="mt-1 shrink-0"
            style={{ color: "var(--shell-accent)" }}
          />
          <div className="flex-1">
            <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
              {reedTimeline.consentDue}
            </div>
            <p
              className="mt-0.5 text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              Drafted in plain language; appears on the family portal as a
              short consent request.
            </p>
          </div>
          <button
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Open consent
          </button>
        </li>
        <li className="flex items-start gap-3 px-5 py-4">
          <AlarmClock
            size={14}
            strokeWidth={1.75}
            className="mt-1 shrink-0"
            style={{ color: "#8a6a2a" }}
          />
          <div className="flex-1">
            <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
              {reedTimeline.windowClose}
            </div>
            <p
              className="mt-0.5 text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              The 60-day evaluation window starts when consent is received.
            </p>
          </div>
        </li>
        <li className="flex items-start gap-3 px-5 py-4">
          <ClipboardCheck
            size={14}
            strokeWidth={1.75}
            className="mt-1 shrink-0"
            style={{ color: "#1f6f44" }}
          />
          <div className="flex-1">
            <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
              {reedTimeline.nextMeeting}
            </div>
            <p
              className="mt-0.5 text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              The team meets again to read the new data and decide what — if
              anything — changes in the plan.
            </p>
          </div>
        </li>
      </ul>
    </section>
  );
}

function RegulationDisclosure() {
  return (
    <details
      className="group mt-8 rounded-md border bg-white"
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
        <ScrollText size={11} strokeWidth={1.75} />
        Why is this step required?
      </summary>
      <div
        className="border-t px-3 py-3"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
          34 CFR § 300.305(a) — Review of existing evaluation data
        </div>
        <p
          className="mt-1 text-xs leading-relaxed"
          style={{ color: "var(--shell-ink)", fontFamily: "var(--font-geist-mono)" }}
        >
          As part of an initial evaluation (if appropriate) and as part of any
          reevaluation… the IEP Team and other qualified professionals, as
          appropriate, must review existing evaluation data on the child,
          including evaluations and information provided by the parents of the
          child; current classroom-based, local, or State assessments, and
          classroom-based observations; and observations by teachers and
          related services providers…
        </p>
        <p
          className="mt-3 inline-flex items-center gap-1.5 text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          <CircleHelp size={11} strokeWidth={1.75} />
          On the basis of that review, the team identifies what additional
          data, if any, are needed.
        </p>
      </div>
    </details>
  );
}
