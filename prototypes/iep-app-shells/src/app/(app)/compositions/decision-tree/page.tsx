// Decision-tree — a flowchart visualizer that knows where you are. The
// example here is a manifestation determination after a disciplinary
// incident: was the behavior caused by the disability? Was the plan
// being implemented as written? Two yes/no questions branch into one
// of three outcomes. The composition lights the path that's been
// walked so far, mutes the other branches, and surfaces a "why does
// this exist?" disclosure at the bottom with the verbatim citation.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  CircleCheck,
  Compass,
  Info,
  Pause,
  Route,
  ScrollText,
  X,
} from "lucide-react";

type AnswerState = "yes" | "no" | "unanswered";

const state: Record<string, AnswerState> = {
  q1: "no", // Was the behavior caused by the disability?
  q2: "yes", // Was the plan being implemented as written?
};

export default function DecisionTreePage() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)]">
      <div className="border-b" style={{ borderColor: "var(--shell-hairline)" }}>
        <div className="mx-auto max-w-6xl px-4 py-4 md:px-8">
          <Link
            href="/compositions"
            className="inline-flex items-center gap-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            <ArrowLeft size={11} strokeWidth={1.75} />
            Compositions
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-10">
        <header>
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <Route size={11} strokeWidth={1.75} />
            Decision tree
          </div>
          <h1
            className="mt-1 font-semibold tracking-tight"
            style={{ fontSize: 26, color: "var(--shell-ink)", letterSpacing: -0.3 }}
          >
            A flowchart that knows where you are.
          </h1>
          <p
            className="mt-2 max-w-2xl text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Worked example: after a disciplinary incident, the team must
            decide whether the behavior was caused by the disability, and
            whether the plan was being implemented as written. Two questions
            point at three outcomes.
          </p>
        </header>

        <BreadcrumbTrail />

        <Flow />

        <ContextCard />
        <RegulationDisclosure />
      </div>
    </div>
  );
}

function BreadcrumbTrail() {
  const steps = [
    { label: "Discipline event", done: true },
    { label: "Manifestation review opened", done: true, current: false },
    { label: "Questions answered", done: false, current: true },
    { label: "Outcome", done: false, current: false },
  ];
  return (
    <ol
      className="mt-6 flex flex-wrap items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-xs"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-center gap-2">
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full"
            style={{
              background: s.done
                ? "rgba(58,142,96,0.16)"
                : s.current
                  ? "var(--shell-accent)"
                  : "#f4f4f7",
              color: s.done ? "#1f6f44" : s.current ? "#fff" : "var(--shell-muted)",
            }}
          >
            {s.done ? (
              <CircleCheck size={11} strokeWidth={2} />
            ) : (
              <span className="font-mono text-[10px]">{i + 1}</span>
            )}
          </span>
          <span style={{ color: s.current ? "var(--shell-ink)" : "var(--shell-muted)" }}>
            {s.label}
          </span>
          {i < steps.length - 1 ? (
            <ChevronRight
              size={11}
              strokeWidth={1.75}
              style={{ color: "var(--shell-muted)" }}
            />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function Flow() {
  return (
    <section
      className="mt-6 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="inline-flex items-center gap-2">
          <Compass
            size={13}
            strokeWidth={1.75}
            style={{ color: "var(--shell-accent)" }}
          />
          <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Was the behavior caused by the disability — or by the plan not being
            followed?
          </span>
        </div>
        <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
          The team's answers are saved as you go.
        </span>
      </header>
      <div className="px-5 py-6 md:px-8 md:py-8">
        <FlowDiagram />
      </div>
    </section>
  );
}

function FlowDiagram() {
  // Layout:
  //       [start]
  //         |
  //       [Q1]
  //      /     \
  //    yes      no
  //     |        |
  //  [outA]    [Q2]
  //           /    \
  //         yes     no
  //          |       |
  //        [outB]  [outC]
  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Row 1 — start + Q1 */}
      <Row>
        <Card kind="start" title="Disciplinary incident" sub="May 6 · Lunchroom" walked />
        <Connector down />
      </Row>
      <Row centered>
        <Card
          kind="question"
          title="Q1 — Was the behavior caused by Alex's disability?"
          sub="The team reviews evaluation data, observation logs, and the FBA."
          walked
          answer={state.q1}
        />
      </Row>
      {/* Branch into yes/no for Q1 */}
      <BranchRow
        left={
          <Card
            kind="outcome"
            tone="warn"
            title="Outcome A — Manifestation"
            sub="Behavior IS a manifestation of the disability. Return to placement; revisit the plan; FBA/BIP."
            walked={state.q1 === "yes"}
            muted={state.q1 !== "yes"}
          />
        }
        right={
          <Card
            kind="question"
            title="Q2 — Was the plan being implemented as written?"
            sub="Check service logs and accommodation fidelity for the period leading up to the incident."
            walked={state.q1 === "no"}
            muted={state.q1 !== "no"}
            answer={state.q2}
          />
        }
        leftLabel="Yes"
        rightLabel="No"
        walkedSide={state.q1 === "yes" ? "left" : state.q1 === "no" ? "right" : null}
      />
      {/* Branch into yes/no for Q2 (only if we went right above) */}
      <BranchRow
        left={
          <Card
            kind="outcome"
            tone="good"
            title="Outcome B — Discipline may proceed"
            sub="Behavior is NOT a manifestation, and the plan WAS being implemented. The school's standard discipline applies, with continued services."
            walked={state.q1 === "no" && state.q2 === "yes"}
            muted={!(state.q1 === "no" && state.q2 === "yes")}
          />
        }
        right={
          <Card
            kind="outcome"
            tone="warn"
            title="Outcome C — Plan not implemented"
            sub="The plan was NOT being implemented. Implementation gaps must be remediated; discipline cannot proceed on this incident alone."
            walked={state.q1 === "no" && state.q2 === "no"}
            muted={!(state.q1 === "no" && state.q2 === "no")}
          />
        }
        leftLabel="Yes"
        rightLabel="No"
        walkedSide={
          state.q1 === "no" && state.q2 === "yes"
            ? "left"
            : state.q1 === "no" && state.q2 === "no"
              ? "right"
              : null
        }
        offset
      />
    </div>
  );
}

function Row({ children, centered }: { children: React.ReactNode; centered?: boolean }) {
  return (
    <div
      className={`flex flex-col items-center gap-3 ${centered ? "" : ""}`}
    >
      {children}
    </div>
  );
}

function BranchRow({
  left,
  right,
  leftLabel,
  rightLabel,
  walkedSide,
  offset,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  leftLabel: string;
  rightLabel: string;
  walkedSide: "left" | "right" | null;
  offset?: boolean;
}) {
  return (
    <div className="relative">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col items-center gap-2">
          <BranchLabel label={leftLabel} walked={walkedSide === "left"} />
          {left}
        </div>
        <div className={`flex flex-col items-center gap-2 ${offset ? "md:mt-0" : ""}`}>
          <BranchLabel label={rightLabel} walked={walkedSide === "right"} />
          {right}
        </div>
      </div>
    </div>
  );
}

function BranchLabel({ label, walked }: { label: string; walked: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider"
      style={{
        background: walked ? "var(--shell-accent)" : "#f4f4f7",
        color: walked ? "#fff" : "var(--shell-muted)",
      }}
    >
      {label}
    </span>
  );
}

function Connector({ down }: { down?: boolean }) {
  if (!down) return null;
  return (
    <span
      aria-hidden
      className="block h-5 w-px"
      style={{ background: "var(--shell-hairline)" }}
    />
  );
}

function Card({
  kind,
  title,
  sub,
  tone,
  walked,
  muted,
  answer,
}: {
  kind: "start" | "question" | "outcome";
  title: string;
  sub?: string;
  tone?: "good" | "warn";
  walked?: boolean;
  muted?: boolean;
  answer?: AnswerState;
}) {
  const palette =
    kind === "outcome"
      ? tone === "good"
        ? { bg: "rgba(58,142,96,0.10)", fg: "#1f6f44", border: "rgba(58,142,96,0.32)" }
        : { bg: "#fdf6ec", fg: "#8a6a2a", border: "rgba(196,136,74,0.32)" }
      : kind === "question"
        ? { bg: "#eef0fb", fg: "var(--shell-accent)", border: "rgba(94,106,210,0.32)" }
        : { bg: "#f4f4f7", fg: "var(--shell-ink)", border: "var(--shell-hairline)" };
  return (
    <div
      className="w-full max-w-md rounded-lg border p-4 transition-opacity"
      style={{
        background: walked ? palette.bg : "#ffffff",
        borderColor: walked ? palette.border : "var(--shell-hairline)",
        opacity: muted ? 0.5 : 1,
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: palette.fg }}
        >
          {kind === "start"
            ? "Start"
            : kind === "question"
              ? "Question"
              : "Outcome"}
        </span>
        {answer && answer !== "unanswered" ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
            style={{
              background: answer === "yes" ? "rgba(58,142,96,0.12)" : "#fdf6ec",
              color: answer === "yes" ? "#1f6f44" : "#8a6a2a",
            }}
          >
            {answer === "yes" ? "Yes" : "No"}
          </span>
        ) : null}
      </div>
      <h3
        className="mt-2 text-[15px] font-semibold leading-snug"
        style={{ color: "var(--shell-ink)" }}
      >
        {title}
      </h3>
      {sub ? (
        <p
          className="mt-1 text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {sub}
        </p>
      ) : null}
      {kind === "question" && walked && answer === "unanswered" ? (
        <div className="mt-3 flex gap-2">
          <button
            className="inline-flex items-center gap-1 rounded-md border bg-white px-2.5 py-1 text-xs"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <CircleCheck size={11} strokeWidth={1.75} />
            Yes
          </button>
          <button
            className="inline-flex items-center gap-1 rounded-md border bg-white px-2.5 py-1 text-xs"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <X size={11} strokeWidth={1.75} />
            No
          </button>
          <button
            className="inline-flex items-center gap-1 rounded-md border bg-white px-2.5 py-1 text-xs"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            <Pause size={11} strokeWidth={1.75} />
            Need more info
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ContextCard() {
  return (
    <section
      className="mt-8 grid grid-cols-1 gap-3 rounded-lg border bg-white p-5 md:grid-cols-3 md:p-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="md:col-span-2">
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Where this lands
        </div>
        <p
          className="mt-1 text-sm leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          The team answered <span className="font-medium">No</span> to Q1
          (behavior not a manifestation) and{" "}
          <span className="font-medium">Yes</span> to Q2 (plan was being
          followed). Outcome B applies: discipline may proceed and services
          continue. A signed determination letter goes to the family today.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <button
          className="inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Generate determination letter
          <ArrowRight size={12} strokeWidth={2} />
        </button>
        <button
          className="inline-flex items-center justify-center gap-1.5 rounded-md border bg-white px-3 py-2 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          Revisit Q2
        </button>
      </div>
    </section>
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
        <ScrollText size={11} strokeWidth={1.75} />
        Where does this two-question structure come from?
      </summary>
      <div
        className="border-t px-3 py-3 text-xs leading-relaxed"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
          34 CFR § 300.530(e)(1)
        </div>
        <p
          className="mt-1"
          style={{ color: "var(--shell-ink)", fontFamily: "var(--font-geist-mono)" }}
        >
          Within 10 school days of any decision to change the placement of a
          child with a disability because of a violation of a code of student
          conduct, the LEA, the parent, and relevant members of the child's
          IEP Team must review all relevant information in the student's file…
          to determine — (i) If the conduct in question was caused by, or had
          a direct and substantial relationship to, the child's disability;
          or (ii) If the conduct in question was the direct result of the
          LEA's failure to implement the IEP.
        </p>
        <p
          className="mt-3 inline-flex items-center gap-1.5"
          style={{ color: "var(--shell-muted)" }}
        >
          <Info size={11} strokeWidth={1.75} />
          The two questions in this tree map directly onto (i) and (ii).
        </p>
      </div>
    </details>
  );
}
