// Referral pipeline — the front-of-house. Funnel strip at the top
// shows the five stages with counts; per-stage columns underneath
// hold candidate cards with their statutory clock. The eye reads the
// funnel to find a bottleneck, the columns to find the next call.

import {
  AlarmClock,
  ChevronRight,
  ClipboardEdit,
  Filter,
  FlaskConical,
  GraduationCap,
  Plus,
  ScrollText,
  Search,
  ShieldCheck,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  referralPipeline,
  referralCounts,
  type ReferralCandidate,
  type ReferralStage,
} from "@/lib/sample-data";

const stages: {
  key: ReferralStage;
  label: string;
  blurb: string;
  Icon: typeof UserPlus;
}[] = [
  { key: "referred", label: "Referred", blurb: "Concern documented", Icon: UserPlus },
  { key: "screened", label: "Screened", blurb: "MTSS data reviewed", Icon: ClipboardEdit },
  { key: "evaluated", label: "Evaluated", blurb: "Full team assessment", Icon: FlaskConical },
  { key: "decision", label: "Decision", blurb: "Eligibility meeting", Icon: ShieldCheck },
  { key: "plan-started", label: "Plan started", blurb: "IEP or 504 drafted", Icon: GraduationCap },
];

export default function PipelinePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Identification · Pipeline"
        title="From first concern to a plan that fits."
        description="Every student in the identification process, with the clock visible. Each card is one step away from someone's next move."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Plus size={13} strokeWidth={2} />
            Open a referral
          </button>
        }
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <FunnelStrip />
        <FilterBar />
        <StageColumns />
        <RegulationDisclosure />
      </div>
    </div>
  );
}

function FunnelStrip() {
  return (
    <section
      className="grid grid-cols-2 gap-3 md:grid-cols-5"
    >
      <FunnelCell stage="referred" count={referralCounts.referred} accent />
      <FunnelCell stage="screened" count={referralCounts.screened} />
      <FunnelCell stage="evaluated" count={referralCounts.evaluated} />
      <FunnelCell stage="decision" count={referralCounts.decision} />
      <FunnelCell stage="plan-started" count={referralCounts.planStarted} tone="good" />
    </section>
  );
}

function FunnelCell({
  stage,
  count,
  accent,
  tone,
}: {
  stage: ReferralStage;
  count: number;
  accent?: boolean;
  tone?: "good";
}) {
  const meta = stages.find((s) => s.key === stage)!;
  const Icon = meta.Icon;
  return (
    <article
      className="flex items-start gap-3 rounded-lg border bg-white p-4"
      style={{
        borderColor: accent ? "rgba(94,106,210,0.32)" : "var(--shell-hairline)",
        background: accent ? "#fafaff" : "#ffffff",
      }}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
        style={{
          background: accent
            ? "var(--shell-accent)"
            : tone === "good"
              ? "rgba(58,142,96,0.16)"
              : "#f4f4f7",
          color: accent ? "#fff" : tone === "good" ? "#1f6f44" : "var(--shell-ink)",
        }}
      >
        <Icon size={15} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          {meta.label}
        </div>
        <div
          className="mt-0.5 font-mono text-xl font-semibold tabular-nums"
          style={{ color: tone === "good" ? "#1f6f44" : "var(--shell-ink)" }}
        >
          {count}
        </div>
        <p
          className="mt-0.5 text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {meta.blurb}
        </p>
      </div>
    </article>
  );
}

function FilterBar() {
  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Pill label="Building" value="Maple Unified · all" />
      <Pill label="Source" value="All" />
      <Pill label="Sort by" value="Days remaining" />
      <div className="ml-auto flex items-center gap-2">
        <div
          className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)", minWidth: 220 }}
        >
          <Search size={13} strokeWidth={1.75} />
          <span>Search student, concern, owner…</span>
        </div>
        <button
          className="flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Filter size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
          View
        </button>
      </div>
    </div>
  );
}

function Pill({ label, value }: { label: string; value: string }) {
  return (
    <button
      className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      <span style={{ color: "var(--shell-muted)" }}>{label}</span>
      <span>{value}</span>
    </button>
  );
}

function StageColumns() {
  return (
    <section className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
      {stages.map((s) => (
        <StageColumn key={s.key} stage={s} />
      ))}
    </section>
  );
}

function StageColumn({ stage }: { stage: (typeof stages)[number] }) {
  const inStage = referralPipeline.filter((p) => p.stage === stage.key);
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="flex items-center gap-2">
          <stage.Icon
            size={13}
            strokeWidth={1.75}
            style={{ color: "var(--shell-muted)" }}
          />
          <span
            className="text-[11px] font-medium uppercase tracking-[0.12em]"
            style={{ color: "var(--shell-ink)" }}
          >
            {stage.label}
          </span>
        </div>
        <span
          className="font-mono text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {inStage.length}
        </span>
      </header>
      <ul className="p-2">
        {inStage.length === 0 ? (
          <li
            className="rounded-md border border-dashed px-3 py-4 text-center text-xs"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
          >
            Empty
          </li>
        ) : (
          inStage.map((c) => (
            <li key={c.id} className="mb-2 last:mb-0">
              <CandidateCard candidate={c} />
            </li>
          ))
        )}
      </ul>
    </section>
  );
}

function CandidateCard({ candidate }: { candidate: ReferralCandidate }) {
  const remaining = candidate.daysAllowedInStage - candidate.daysInStage;
  const urgent = remaining < 4;
  return (
    <article
      className="rounded-md border p-3"
      style={{
        borderColor: urgent ? "rgba(196,86,74,0.32)" : "var(--shell-hairline)",
        background: urgent ? "#fdf8f6" : "#ffffff",
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          {candidate.shortName}
        </span>
        <span
          className="font-mono text-[10px]"
          style={{
            color: urgent ? "#8a342a" : "var(--shell-muted)",
          }}
        >
          {remaining}d left
        </span>
      </div>
      <div className="mt-0.5 text-[11px]" style={{ color: "var(--shell-muted)" }}>
        {candidate.grade} · {candidate.building}
      </div>
      <p
        className="mt-1.5 text-xs leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {candidate.concernArea}
      </p>
      <div
        className="mt-2 flex items-baseline gap-1.5 text-[11px]"
        style={{ color: "var(--shell-muted)" }}
      >
        <AlarmClock size={10} strokeWidth={1.75} />
        <span>{candidate.nextStep}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span
          className="font-mono text-[10px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {candidate.owner}
        </span>
        <button
          className="inline-flex items-center gap-0.5 text-[11px] font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          Open
          <ChevronRight size={11} strokeWidth={1.75} />
        </button>
      </div>
    </article>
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
        Where do these clocks come from?
      </summary>
      <div
        className="border-t px-3 py-3 text-xs leading-relaxed"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <p style={{ fontFamily: "var(--font-geist-mono)", color: "var(--shell-ink)" }}>
          <span style={{ color: "var(--shell-muted)" }}>34 CFR § 300.301(c) — </span>
          Initial evaluations must be completed within 60 days of receiving
          parental consent (or within the State-established timeline).
        </p>
        <p
          className="mt-2"
          style={{ fontFamily: "var(--font-geist-mono)", color: "var(--shell-ink)" }}
        >
          <span style={{ color: "var(--shell-muted)" }}>34 CFR § 300.323(c) — </span>
          IEPs must be in effect at the beginning of each school year for each
          child with a disability within the agency's jurisdiction.
        </p>
        <p
          className="mt-3 inline-flex items-center gap-1.5"
          style={{ color: "var(--shell-muted)" }}
        >
          <Stethoscope size={11} strokeWidth={1.75} />
          State-level timelines for steps before evaluation vary; the defaults
          shown reflect typical district policy.
        </p>
      </div>
    </details>
  );
}

