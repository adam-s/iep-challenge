// Eligibility decision — three required findings turned into a
// structured worksheet. The decision-tree composition is the right
// pattern for two-branch flowcharts; this is the three-finding
// variant. Each finding gets a yes/no/unknown answer plus an evidence
// list, and the bottom panel reports the overall decision.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CircleX,
  ScrollText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import {
  eligibilityFindings,
  eligibilityStudent,
  type EligibilityFinding,
} from "@/lib/sample-data";

export default function EligibilityPage() {
  const allYes = eligibilityFindings.every((f) => f.answer === "yes");
  return (
    <div>
      <PageHeader
        eyebrow="Identification · Eligibility"
        title="Three findings, one decision."
        description="To start a plan, the team must agree on three things. Each finding here gets an answer, with evidence. The decision flows when the three lines up."
      />
      <div className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-6">
        <Crumbs />
        <ContextStrip />
        <ol className="mt-5 space-y-4">
          {eligibilityFindings.map((f) => (
            <li key={f.id}>
              <FindingCard finding={f} />
            </li>
          ))}
        </ol>
        <DecisionPanel allYes={allYes} />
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
        href="/pipeline"
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        Pipeline
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>
        {eligibilityStudent.shortName} · eligibility
      </span>
    </nav>
  );
}

function ContextStrip() {
  return (
    <section
      className="flex flex-wrap items-center gap-4 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span className="inline-flex items-center gap-1.5">
        <ShieldCheck size={12} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
        <span style={{ color: "var(--shell-ink)" }}>{eligibilityStudent.fullName}</span>
      </span>
      <span>·</span>
      <span>
        {eligibilityStudent.grade} · {eligibilityStudent.building}
      </span>
      <span>·</span>
      <span>
        Case #{" "}
        <span className="font-mono" style={{ color: "var(--shell-ink)" }}>
          {eligibilityStudent.caseNumber}
        </span>
      </span>
      <span className="ml-auto">
        Decision meeting · {eligibilityStudent.meeting}
      </span>
    </section>
  );
}

function FindingCard({ finding }: { finding: EligibilityFinding }) {
  const tone = answerTone(finding.answer);
  return (
    <article
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-start md:gap-5 md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          style={{ background: "var(--shell-accent)", color: "#fff" }}
        >
          {finding.number}
        </span>
        <div className="min-w-0 flex-1">
          <h3
            className="text-[17px] font-semibold tracking-tight"
            style={{ color: "var(--shell-ink)" }}
          >
            {finding.label}
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {finding.question}
          </p>
        </div>
        <AnswerPicker value={finding.answer} />
      </header>
      <div className="px-5 py-4 md:px-6">
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Evidence the team is using
        </div>
        <ul className="mt-2 space-y-1.5">
          {finding.evidence.map((e) => (
            <li
              key={e}
              className="flex items-start gap-2 text-sm leading-relaxed"
              style={{ color: "var(--shell-ink)" }}
            >
              <span
                aria-hidden
                className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: tone.dot }}
              />
              {e}
            </li>
          ))}
        </ul>
        <details
          className="group mt-3 inline-block rounded-md border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <summary
            className="flex cursor-pointer items-center gap-2 px-2.5 py-1 text-[11px]"
            style={{ color: "var(--shell-muted)" }}
          >
            <ChevronRight
              size={10}
              strokeWidth={1.75}
              className="transition-transform group-open:rotate-90"
            />
            What's the regulation say?
          </summary>
          <div
            className="border-t px-2.5 py-2 text-[11px] leading-relaxed"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="font-mono"
              style={{ color: "var(--shell-muted)" }}
            >
              {finding.citation.title}
            </div>
            <p
              className="mt-1"
              style={{
                color: "var(--shell-ink)",
                fontFamily: "var(--font-geist-mono)",
              }}
            >
              {finding.citation.body}
            </p>
          </div>
        </details>
      </div>
    </article>
  );
}

function answerTone(a: EligibilityFinding["answer"]) {
  if (a === "yes")
    return { bg: "rgba(58,142,96,0.12)", fg: "#1f6f44", dot: "#1f6f44" };
  if (a === "no")
    return { bg: "#fbeeea", fg: "#8a342a", dot: "#8a342a" };
  return { bg: "#fdf6ec", fg: "#8a6a2a", dot: "#8a6a2a" };
}

function AnswerPicker({ value }: { value: EligibilityFinding["answer"] }) {
  const options: { key: EligibilityFinding["answer"]; label: string; Icon: typeof CircleCheck }[] = [
    { key: "yes", label: "Yes", Icon: CircleCheck },
    { key: "unknown", label: "More info", Icon: CircleHelp },
    { key: "no", label: "No", Icon: CircleX },
  ];
  return (
    <div className="flex gap-1">
      {options.map((o) => {
        const on = o.key === value;
        const t = answerTone(o.key);
        return (
          <button
            key={o.key}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs"
            style={{
              background: on ? t.bg : "#ffffff",
              borderColor: on ? t.fg : "var(--shell-hairline)",
              color: on ? t.fg : "var(--shell-muted)",
              fontWeight: on ? 500 : 400,
            }}
          >
            <o.Icon size={11} strokeWidth={1.75} />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function DecisionPanel({ allYes }: { allYes: boolean }) {
  return (
    <section
      className="mt-8 overflow-hidden rounded-lg border"
      style={{
        borderColor: allYes ? "rgba(58,142,96,0.32)" : "rgba(196,86,74,0.32)",
        background: allYes ? "rgba(58,142,96,0.06)" : "#fdf8f6",
      }}
    >
      <header
        className="flex items-center justify-between gap-3 px-5 py-3 md:px-6"
        style={{
          borderBottom: `1px solid ${allYes ? "rgba(58,142,96,0.24)" : "rgba(196,86,74,0.24)"}`,
        }}
      >
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: allYes ? "#1f6f44" : "#8a342a" }}
        >
          <Sparkles size={11} strokeWidth={1.75} />
          Decision
        </div>
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider"
          style={{
            background: allYes ? "rgba(58,142,96,0.16)" : "rgba(196,86,74,0.16)",
            color: allYes ? "#1f6f44" : "#8a342a",
          }}
        >
          {allYes ? "Eligible" : "Not eligible"}
        </span>
      </header>
      <div className="px-5 py-5 md:px-6">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 22, color: "var(--shell-ink)", letterSpacing: -0.3 }}
        >
          {allYes
            ? `${eligibilityStudent.shortName} is eligible for special-education services.`
            : `The team does not have enough evidence to make a plan today.`}
        </h2>
        <p
          className="mt-2 max-w-prose text-sm leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          {allYes
            ? "All three required findings are answered yes with evidence on file. Open the plan composer to draft the initial plan; consent for services will go to the family alongside."
            : "Without all three findings answered yes, the team should either gather more data, revisit the existing data, or document why the answer is no and notify the family."}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-white"
            style={{
              background: allYes ? "var(--shell-accent)" : "#8a342a",
            }}
          >
            {allYes ? (
              <>
                <CheckCircle2 size={13} strokeWidth={1.75} />
                Open the plan composer
                <ArrowRight size={12} strokeWidth={2} />
              </>
            ) : (
              <>Generate notice of finding</>
            )}
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-2 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            Schedule a follow-up meeting
          </button>
          <button
            className="text-sm"
            style={{ color: "var(--shell-muted)" }}
          >
            Save the worksheet
          </button>
        </div>
      </div>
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
        The three-finding rule
      </summary>
      <div
        className="border-t px-3 py-3 text-xs leading-relaxed"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <p
          style={{
            color: "var(--shell-ink)",
            fontFamily: "var(--font-geist-mono)",
          }}
        >
          <span style={{ color: "var(--shell-muted)" }}>34 CFR § 300.306 — </span>
          A child must not be determined to be a child with a disability if
          the determinant factor for that determination is lack of appropriate
          instruction in reading; lack of appropriate instruction in math; or
          limited English proficiency. The three findings shown on this page
          reflect the structure of § 300.8 (definition) plus the need-for-
          specially-designed-instruction requirement of § 300.39(b)(3).
        </p>
      </div>
    </details>
  );
}
