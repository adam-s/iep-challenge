// Behavior A-B-C entry — fast focused entry for an incident. Single
// column: student picker → time → antecedent → behavior (with tag
// chips) → consequence → duration + intensity → save. Recent
// incidents below for context. Person-first, observational language;
// the form prompts what to write without putting jargon in chrome.

import {
  AlarmClock,
  ArrowDownToLine,
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Info,
  Sparkles,
  User,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  behaviorIncidents,
  behaviorSummary,
  behaviorTagPalette,
  type BehaviorIncident,
} from "@/lib/sample-data";

export default function BehaviorLogPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Logs · Behavior"
        title="An incident, in a minute."
        description="Three boxes — what happened before, what happened, what happened next — plus the basics. The behavior column on monitoring reads from here."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <ArrowDownToLine size={13} strokeWidth={1.75} />
            Export this week
          </button>
        }
      />
      <div className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-6">
        <SummaryStrip />
        <ModeRow />
        <EntryCard />
        <RecentIncidents incidents={behaviorIncidents} />
        <PrivacyFootnote />
      </div>
    </div>
  );
}

function ModeRow() {
  // Catalog affordance — distinguishes the two purposes that share
  // the same A-B-C data shape. Data-collection feeds an active BIP
  // (informs intervention); incident-log feeds discipline tracking.
  // The lift wires these to two different downstream tables.
  return (
    <section
      className="mt-4 flex flex-wrap items-baseline gap-3 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <span
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        What is this entry for?
      </span>
      <div className="flex gap-1.5">
        <button
          className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs"
          style={{
            borderColor: "var(--shell-accent)",
            background: "#fafaff",
            color: "var(--shell-accent)",
            fontWeight: 500,
          }}
        >
          Data collection
          <span className="font-mono text-[10px]" style={{ opacity: 0.7 }}>
            ↦ active plan
          </span>
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
        >
          Incident log
          <span className="font-mono text-[10px]">↦ discipline</span>
        </button>
      </div>
      <p
        className="ml-auto max-w-prose text-[11px] leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Data collection informs the behavior plan that's already in place;
        incident logs feed campus tracking and discipline review.
      </p>
    </section>
  );
}

function SummaryStrip() {
  return (
    <section
      className="grid grid-cols-2 gap-3 md:grid-cols-4"
    >
      <Stat label="Today" value={String(behaviorSummary.todayCount)} sub="incidents" />
      <Stat label="This week" value={String(behaviorSummary.weekCount)} sub="incidents" />
      <Stat label="Students" value={String(behaviorSummary.studentsAffected)} sub="affected" />
      <Stat
        label="FBA in progress"
        value={String(behaviorSummary.fbaInProgress)}
        sub="Jordan P."
        tone="warn"
      />
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "warn";
}) {
  const color = tone === "warn" ? "#8a6a2a" : "var(--shell-ink)";
  return (
    <div
      className="rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </div>
      <div
        className="mt-1 font-mono text-xl font-semibold tabular-nums"
        style={{ color }}
      >
        {value}
      </div>
      <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
        {sub}
      </div>
    </div>
  );
}

function EntryCard() {
  return (
    <section
      className="mt-6 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "rgba(94,106,210,0.32)", background: "#fafaff" }}
    >
      <header
        className="flex items-center justify-between gap-3 px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <Sparkles size={11} strokeWidth={1.75} />
            New incident
          </div>
          <h2
            className="mt-1 text-[17px] font-semibold tracking-tight"
            style={{ color: "var(--shell-ink)" }}
          >
            Log what you observed
          </h2>
        </div>
        <span
          className="hidden md:inline-flex items-center gap-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <Info size={11} strokeWidth={1.75} />
          Person-first, observational — no labels.
        </span>
      </header>

      <div className="space-y-5 px-5 py-5 md:px-6 md:py-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Picker
            label="Student"
            value="Jordan P."
            icon={<User size={12} strokeWidth={1.75} />}
          />
          <Picker
            label="When"
            value="Today, 10:14 am"
            icon={<Calendar size={12} strokeWidth={1.75} />}
          />
          <Picker
            label="Setting"
            value="General ed · math, period 3"
            icon={<Clock size={12} strokeWidth={1.75} />}
          />
        </div>

        <PromptedBox
          letter="A"
          label="Antecedent — what was happening just before"
          placeholder="What was the room doing? What was Alex asked to do?"
          defaultValue="Asked to start independent multi-step word problems."
        />
        <PromptedBox
          letter="B"
          label="Behavior — what you saw, in observable terms"
          placeholder="What did the student do, exactly? Avoid labels."
          defaultValue="Refused verbally; put head down; pushed paper away."
        >
          <TagPicker />
        </PromptedBox>
        <PromptedBox
          letter="C"
          label="Consequence — what happened next"
          placeholder="What did adults do? How did the student respond?"
          defaultValue="MM offered a 2-minute break + partner work; student returned to task within four minutes."
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField
            label="Duration (minutes)"
            value={4}
            min={0}
            max={60}
          />
          <IntensityField />
        </div>

        <div
          className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              className="inline-flex items-center gap-1 rounded-md border bg-white px-2 py-1"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-muted)",
              }}
            >
              <Camera size={11} strokeWidth={1.75} />
              Attach a photo
            </button>
            <button
              className="rounded-md px-2 py-1"
              style={{ color: "var(--shell-muted)" }}
            >
              Save as draft
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="rounded-md border bg-white px-3 py-2 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              Save & log another
            </button>
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              <CheckCircle2 size={13} strokeWidth={1.75} />
              Save incident
              <ArrowRight size={12} strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Picker({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <button className="block w-full text-left">
      <span
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      <span
        className="mt-1 flex items-center justify-between rounded-md border bg-white px-3 py-2 text-sm"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon ? (
            <span style={{ color: "var(--shell-muted)" }}>{icon}</span>
          ) : null}
          <span className="truncate">{value}</span>
        </span>
        <ChevronDown size={12} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
      </span>
    </button>
  );
}

function PromptedBox({
  letter,
  label,
  placeholder,
  defaultValue,
  children,
}: {
  letter: string;
  label: string;
  placeholder: string;
  defaultValue: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span
          className="flex h-6 w-6 items-center justify-center rounded-md text-xs font-semibold"
          style={{ background: "var(--shell-accent)", color: "#fff" }}
        >
          {letter}
        </span>
        <span
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {label}
        </span>
      </div>
      <textarea
        rows={3}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className="mt-2 block w-full resize-none rounded-md border bg-white px-3 py-2 text-[15px] leading-relaxed outline-none"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      />
      {children}
    </div>
  );
}

function TagPicker() {
  const selected = new Set(["verbal-refusal", "task-avoidance"]);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px]" style={{ color: "var(--shell-muted)" }}>
        Tags:
      </span>
      {behaviorTagPalette.map((t) => {
        const on = selected.has(t);
        return (
          <button
            key={t}
            className="rounded-full px-2 py-0.5 text-[11px]"
            style={{
              background: on ? "var(--shell-accent)" : "transparent",
              color: on ? "#fff" : "var(--shell-ink)",
              border: on ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            {t}
          </button>
        );
      })}
    </div>
  );
}

function NumberField({
  label,
  value,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
}) {
  return (
    <label className="block">
      <span
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      <input
        type="number"
        defaultValue={value}
        className="mt-1 block w-full rounded-md border bg-white px-3 py-2 font-mono text-sm outline-none"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      />
    </label>
  );
}

function IntensityField() {
  const value = 2;
  return (
    <div>
      <span
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Intensity
      </span>
      <div className="mt-1 flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            className="flex h-9 flex-1 items-center justify-center rounded-md font-mono text-sm tabular-nums"
            style={{
              background: n <= value ? "var(--shell-accent)" : "#ffffff",
              color: n <= value ? "#fff" : "var(--shell-muted)",
              border: "1px solid var(--shell-hairline)",
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <div
        className="mt-1 text-[11px]"
        style={{ color: "var(--shell-muted)" }}
      >
        1 = minor · 5 = required safety response
      </div>
    </div>
  );
}

function RecentIncidents({ incidents }: { incidents: BehaviorIncident[] }) {
  return (
    <section className="mt-8">
      <header className="flex items-baseline justify-between">
        <h2
          className="text-[15px] font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          Recent — context for the trend
        </h2>
        <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
          Last 7 days
        </span>
      </header>
      <ul className="mt-3 space-y-3">
        {incidents.map((i) => (
          <li key={i.id}>
            <IncidentRow incident={i} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function IncidentRow({ incident }: { incident: BehaviorIncident }) {
  return (
    <article
      className="rounded-lg border bg-white p-4"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            {incident.studentShortName}
          </span>
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {incident.setting}
          </span>
        </div>
        <div
          className="flex items-center gap-2 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <span className="inline-flex items-center gap-1">
            <AlarmClock size={11} strokeWidth={1.75} />
            {incident.durationMinutes} min
          </span>
          <span>·</span>
          <span>
            Intensity{" "}
            <span className="font-mono" style={{ color: "var(--shell-ink)" }}>
              {incident.intensity}
            </span>
          </span>
          <span>·</span>
          <span>{formatDateTime(incident.at)}</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        <Quote letter="A" body={incident.antecedent} />
        <Quote letter="B" body={incident.behavior} />
        <Quote letter="C" body={incident.consequence} />
      </div>
      {incident.tags.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {incident.tags.map((t) => (
            <span
              key={t}
              className="rounded-full border px-2 py-0.5 text-[10px]"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-muted)",
              }}
            >
              {t}
            </span>
          ))}
          <span className="text-[10px]" style={{ color: "var(--shell-muted)" }}>
            · observed by {incident.observer}
          </span>
        </div>
      ) : null}
    </article>
  );
}

function Quote({ letter, body }: { letter: string; body: string }) {
  return (
    <div
      className="rounded-md border bg-white p-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <span
        className="flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-semibold"
        style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
      >
        {letter}
      </span>
      <p
        className="mt-2 text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {body}
      </p>
    </div>
  );
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function PrivacyFootnote() {
  return (
    <p
      className="mt-8 max-w-2xl text-xs leading-relaxed"
      style={{ color: "var(--shell-muted)" }}
    >
      Incident records live in the student's plan file. They become evidence
      for the functional assessment if one is opened, and they roll into the
      behavior column on monitoring. Use observable, person-first language —
      what you saw, not what you concluded.
    </p>
  );
}
