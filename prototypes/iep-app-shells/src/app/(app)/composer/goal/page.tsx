// SMART goal builder — the live-grading editor for a single annual goal.
// Two-pane layout: editor on the left, SMART rubric + variants + plan
// preview on the right. Each rubric row turns green when the criterion
// is met; hints explain *why*. The "Looks good" CTA is gated on all
// five being green.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  GitCompare,
  Info,
  Save,
  Sparkles,
  Target,
} from "lucide-react";
import { draftGoal, type SmartCriterion } from "@/lib/sample-data";

export default function GoalBuilderPage() {
  const allGreen = draftGoal.smart.every((c) => c.met);
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-6">
      <Crumbs />
      <BuilderHeader allGreen={allGreen} />
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Editor />
        <SidePanel allGreen={allGreen} />
      </div>
      <PlanPreview />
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
        href="/composer"
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        Plan composer
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>Goal builder</span>
    </nav>
  );
}

function BuilderHeader({ allGreen }: { allGreen: boolean }) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          <Target size={11} strokeWidth={1.75} />
          New annual goal
        </div>
        <h1
          className="mt-1 font-semibold tracking-tight"
          style={{ fontSize: 26, color: "var(--shell-ink)", letterSpacing: -0.3 }}
        >
          {draftGoal.area}
        </h1>
        <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--shell-muted)" }}>
          Write the goal once. The rubric tells you when it's tight enough to
          land in the plan.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          className="rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          Save draft
        </button>
        <button
          disabled={!allGreen}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{
            background: allGreen ? "var(--shell-accent)" : "#cfd1d8",
            cursor: allGreen ? "pointer" : "not-allowed",
          }}
        >
          <Save size={13} strokeWidth={1.75} />
          Add to plan
          <ArrowRight size={12} strokeWidth={2} />
        </button>
      </div>
    </header>
  );
}

function Editor() {
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h2 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Goal text
        </h2>
        <button
          className="inline-flex items-center gap-1.5 text-xs"
          style={{ color: "var(--shell-accent)" }}
        >
          <Sparkles size={11} strokeWidth={1.75} />
          Suggest a tighter draft
        </button>
      </header>
      <div className="px-5 py-5">
        <textarea
          rows={5}
          defaultValue={draftGoal.textDraft}
          className="block w-full resize-none rounded-md border bg-white px-4 py-3 text-[17px] leading-relaxed outline-none"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
        <div
          className="mt-1.5 flex items-center justify-between text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          <span>
            {draftGoal.textDraft.length} characters · keep it under ~300 for
            family readability
          </span>
          <span className="inline-flex items-center gap-1">
            <Info size={11} strokeWidth={1.75} />
            Family will see a plain-language version
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Baseline" value={draftGoal.baseline} />
          <Field label="Aim" value={draftGoal.aim} accent />
          <Field label="Cadence" value={draftGoal.cadence} />
        </div>

        <div className="mt-4">
          <label
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Measurement source
          </label>
          <button
            className="mt-1 flex w-full items-center justify-between rounded-md border bg-white px-3 py-2 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: "var(--shell-accent)" }}
              />
              {draftGoal.measurementSource}
            </span>
            <ChevronDown size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
          </button>
          <p className="mt-1 text-[11px]" style={{ color: "var(--shell-muted)" }}>
            This probe is already wired to Alex's caseload.
          </p>
        </div>
      </div>
    </section>
  );
}

function Field({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div>
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </div>
      <div
        className="mt-1 rounded-md border px-3 py-2 font-mono text-sm tabular-nums"
        style={{
          borderColor: accent ? "rgba(94,106,210,0.32)" : "var(--shell-hairline)",
          background: accent ? "#fafaff" : "#ffffff",
          color: accent ? "var(--shell-accent)" : "var(--shell-ink)",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function SidePanel({ allGreen }: { allGreen: boolean }) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
      <SmartRubric allGreen={allGreen} />
      <Variants />
    </aside>
  );
}

function SmartRubric({ allGreen }: { allGreen: boolean }) {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Live check · SMART
        </h3>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{
            background: allGreen ? "rgba(58,142,96,0.12)" : "#fdf6ec",
            color: allGreen ? "#1f6f44" : "#8a6a2a",
          }}
        >
          {allGreen ? "All five — ready" : "Not yet"}
        </span>
      </header>
      <ul>
        {draftGoal.smart.map((c) => (
          <li key={c.key}>
            <RubricRow criterion={c} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function RubricRow({ criterion }: { criterion: SmartCriterion }) {
  return (
    <div
      className="flex items-start gap-3 px-4 py-3"
      style={{ borderTop: "1px solid var(--shell-hairline)" }}
    >
      <span
        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
        style={{
          background: criterion.met ? "rgba(58,142,96,0.16)" : "#f4f4f7",
          color: criterion.met ? "#1f6f44" : "var(--shell-muted)",
        }}
      >
        {criterion.met ? (
          <CheckCircle2 size={13} strokeWidth={1.75} />
        ) : (
          <Info size={13} strokeWidth={1.75} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          {criterion.label}
        </div>
        <p
          className="mt-0.5 text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {criterion.hint}
        </p>
      </div>
    </div>
  );
}

function Variants() {
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center gap-2 px-4 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <GitCompare size={12} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
        <h3
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Try a variant
        </h3>
      </header>
      <ul>
        {draftGoal.variants.map((v) => (
          <li
            key={v.label}
            className="px-4 py-3"
            style={{ borderTop: "1px solid var(--shell-hairline)" }}
          >
            <div className="text-sm" style={{ color: "var(--shell-ink)" }}>
              {v.label}
            </div>
            <p
              className="mt-0.5 text-xs leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {v.reason}
            </p>
            <button
              className="mt-1.5 text-[11px] font-medium"
              style={{ color: "var(--shell-accent)" }}
            >
              Swap in
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlanPreview() {
  return (
    <section
      className="mt-8 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)", background: "#fafaff" }}
      >
        <div>
          <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Preview · how this lands in the plan
          </h3>
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Goal #2 of 4 · sits in the Annual goals section.
          </p>
        </div>
        <Link
          href="/family"
          className="inline-flex items-center gap-1 text-xs font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          See the family version <ArrowRight size={11} strokeWidth={2} />
        </Link>
      </header>
      <div className="px-5 py-5 md:px-6 md:py-6">
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Annual goal · {draftGoal.area}
        </div>
        <p
          className="mt-2 max-w-prose text-[17px] leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          {draftGoal.textDraft}
        </p>
        <div
          className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <span>
            Baseline{" "}
            <span className="font-mono" style={{ color: "var(--shell-ink)" }}>
              {draftGoal.baseline}
            </span>
          </span>
          <span>
            Aim{" "}
            <span className="font-mono" style={{ color: "var(--shell-accent)" }}>
              {draftGoal.aim}
            </span>
          </span>
          <span>
            Probe{" "}
            <span style={{ color: "var(--shell-ink)" }}>
              {draftGoal.measurementSource}
            </span>{" "}
            · {draftGoal.cadence.toLowerCase()}
          </span>
        </div>
      </div>
    </section>
  );
}
