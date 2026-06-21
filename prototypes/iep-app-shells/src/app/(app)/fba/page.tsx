// FBA → BIP — functional behavior assessment turning the behavior log
// into a hypothesis and an intervention plan. Three rooms: patterns
// (what triggers Alex's behaviors), function hypothesis (why),
// replacement + intervention plan (what we do about it). Reads the
// behavior log upstream and would write back into goal #4.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  ChevronRight,
  Layers,
  ScrollText,
  Sparkles,
  Target,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  fbaHypothesis,
  fbaPatterns,
  fbaPlan,
  fbaReplacements,
  type FbaHypothesis,
  type FbaIntervention,
} from "@/lib/sample-data";

export default function FbaPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Functional behavior assessment"
        title="From behavior log to plan, in one read."
        description="The patterns the team sees in the behavior log. The function the team thinks is most likely. The replacement behaviors and supports we'll teach."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Promote to a Behavior Intervention Plan
            <ArrowRight size={12} strokeWidth={2} />
          </button>
        }
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-6">
        <Crumbs />

        <Room number="1" title="What the data shows" aside="Antecedent patterns">
          <PatternList />
          <SourceLink />
        </Room>

        <Room number="2" title="Why we think it happens" aside="Function hypothesis">
          <HypothesisCard hypothesis={fbaHypothesis} />
        </Room>

        <Room
          number="3"
          title="What we'll teach and do instead"
          aside="Replacement behaviors + intervention plan"
        >
          <ReplacementsCard />
          <PlanLayers />
        </Room>

        <RegulationDisclosure />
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
        href="/log/behavior"
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        Behavior log
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>Jordan P. · functional assessment</span>
    </nav>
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
    <section className="mt-7">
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
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function PatternList() {
  const total = fbaPatterns.reduce((acc, p) => acc + p.count, 0);
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          {fbaPatterns.length} recurring triggers
        </h3>
        <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
          From {total} logged incidents this trimester
        </span>
      </header>
      <ul className="divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
        {fbaPatterns.map((p) => {
          const pct = Math.round((p.count / total) * 100);
          return (
            <li key={p.id} className="px-5 py-4">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <div
                    className="text-[15px] font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {p.trigger}
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
                    Most common outcome: {p.topConsequence}
                  </p>
                </div>
                <span
                  className="font-mono text-sm tabular-nums shrink-0"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {p.count}
                </span>
              </div>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                style={{ background: "#f4f4f7" }}
              >
                <div
                  className="h-full"
                  style={{
                    width: `${pct}%`,
                    background: "var(--shell-accent)",
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SourceLink() {
  return (
    <Link
      href="/log/behavior"
      className="inline-flex items-center gap-1 text-xs"
      style={{ color: "var(--shell-accent)" }}
    >
      Open the behavior log for source incidents
      <ChevronRight size={11} strokeWidth={1.75} />
    </Link>
  );
}

function HypothesisCard({ hypothesis }: { hypothesis: FbaHypothesis }) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
          style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
        >
          <Brain size={16} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-accent)" }}
            >
              Most likely function
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-medium"
              style={{
                background: "rgba(58,142,96,0.12)",
                color: "#1f6f44",
              }}
            >
              {hypothesis.confidence.toUpperCase()} confidence
            </span>
          </div>
          <h3
            className="mt-1 text-[20px] font-semibold tracking-tight"
            style={{ color: "var(--shell-ink)" }}
          >
            {hypothesis.label}
          </h3>
          <p
            className="mt-2 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-ink)" }}
          >
            {hypothesis.rationale}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <FunctionPill label="Escape" current={hypothesis.function === "escape"} />
            <FunctionPill label="Attention" current={hypothesis.function === "attention"} />
            <FunctionPill label="Access" current={hypothesis.function === "access"} />
            <FunctionPill label="Sensory" current={hypothesis.function === "sensory"} />
            <button
              className="ml-auto inline-flex items-center gap-1 text-xs"
              style={{ color: "var(--shell-accent)" }}
            >
              <Sparkles size={11} strokeWidth={1.75} />
              Re-draft from the data
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function FunctionPill({ label, current }: { label: string; current: boolean }) {
  return (
    <button
      className="rounded-full px-3 py-1 text-[11px]"
      style={{
        background: current ? "var(--shell-accent)" : "#ffffff",
        color: current ? "#fff" : "var(--shell-muted)",
        border: current ? "none" : "1px solid var(--shell-hairline)",
      }}
    >
      {label}
    </button>
  );
}

function ReplacementsCard() {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center gap-2 px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <Target size={13} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
        <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Replacement behaviors to teach
        </h3>
      </header>
      <ul>
        {fbaReplacements.map((r, i) => (
          <li
            key={r.id}
            className="px-5 py-4"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <div
              className="text-[15px] font-medium leading-snug"
              style={{ color: "var(--shell-ink)" }}
            >
              {r.request}
            </div>
            <p
              className="mt-1 text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              <span style={{ color: "var(--shell-ink)" }}>How — </span>
              {r.how}
            </p>
            <p
              className="mt-0.5 text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              Owner: {r.who}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlanLayers() {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center gap-2 px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <Layers size={13} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
        <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Intervention plan · four layers
        </h3>
      </header>
      <ul>
        {fbaPlan.map((i, idx) => (
          <li
            key={i.id}
            className="grid grid-cols-1 gap-2 px-5 py-4 md:grid-cols-[120px_minmax(0,1fr)] md:items-start md:gap-4"
            style={{
              borderTop: idx === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <LayerChip layer={i.layer} />
            <div>
              <div
                className="text-[15px] font-medium leading-snug"
                style={{ color: "var(--shell-ink)" }}
              >
                {i.label}
              </div>
              <p
                className="mt-1 text-sm leading-relaxed"
                style={{ color: "var(--shell-muted)" }}
              >
                {i.detail}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LayerChip({ layer }: { layer: FbaIntervention["layer"] }) {
  const meta: Record<
    FbaIntervention["layer"],
    { label: string; bg: string; fg: string }
  > = {
    antecedent: { label: "Antecedent", bg: "#eef0fb", fg: "var(--shell-accent)" },
    teaching: { label: "Teaching", bg: "rgba(58,142,96,0.12)", fg: "#1f6f44" },
    consequence: { label: "Consequence", bg: "#fbf4ec", fg: "#8a6a2a" },
    data: { label: "Data", bg: "#f0eff8", fg: "#4a3a72" },
  };
  const m = meta[layer];
  return (
    <span
      className="inline-flex items-center self-start rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider"
      style={{ background: m.bg, color: m.fg }}
    >
      {m.label}
    </span>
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
        When is a functional behavior assessment required?
      </summary>
      <div
        className="border-t px-3 py-3"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
          34 CFR § 300.530(f)(1)
        </div>
        <p
          className="mt-1 text-xs leading-relaxed"
          style={{ color: "var(--shell-ink)", fontFamily: "var(--font-geist-mono)" }}
        >
          If a determination is made that the conduct was a manifestation of
          the child's disability, the IEP Team must either conduct a
          functional behavioral assessment, unless the LEA had conducted a
          functional behavioral assessment before the behavior that resulted
          in the change of placement occurred, and implement a behavioral
          intervention plan for the child…
        </p>
      </div>
    </details>
  );
}
