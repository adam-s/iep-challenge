// Revision-diff — two columns showing v1 and v2 of a plan section with
// line-level diff: removed lines tinted red on the left, added lines
// tinted green on the right, unchanged lines muted. Approve / decline
// rail on the right. The grammar for any plan amendment, goal edit, or
// PWN revision.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Circle,
  Clock,
  GitBranch,
  GitCompare,
  MessageSquareDot,
  ThumbsDown,
  ThumbsUp,
  UserRound,
} from "lucide-react";

type Line =
  | { kind: "same"; text: string }
  | { kind: "removed"; text: string }
  | { kind: "added"; text: string };

const v1Lines: Line[] = [
  { kind: "same", text: "By June 2026, given grade-level passages from the third-grade benchmark set, Alex will read" },
  { kind: "removed", text: "65 words correctly per minute on three consecutive weekly probes." },
  { kind: "same", text: "" },
  { kind: "same", text: "Baseline: 48 wpm (February 12, 2026)." },
  { kind: "same", text: "Measurement: AIMSweb Plus weekly probes." },
  { kind: "removed", text: "Reviewed at each progress-note cycle (quarterly)." },
];

const v2Lines: Line[] = [
  { kind: "same", text: "By June 2026, given grade-level passages from the third-grade benchmark set, Alex will read" },
  { kind: "added", text: "70 words correctly per minute on three consecutive weekly probes." },
  { kind: "same", text: "" },
  { kind: "same", text: "Baseline: 48 wpm (February 12, 2026)." },
  { kind: "same", text: "Measurement: AIMSweb Plus weekly probes." },
  { kind: "added", text: "Reviewed at each progress-note cycle (quarterly) AND at trimester data days." },
];

export default function RevisionDiffPage() {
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
            <GitCompare size={11} strokeWidth={1.75} />
            Revision diff
          </div>
          <h1
            className="mt-1 font-semibold tracking-tight"
            style={{ fontSize: 26, color: "var(--shell-ink)", letterSpacing: -0.3 }}
          >
            What the team is proposing to change.
          </h1>
          <p
            className="mt-2 max-w-2xl text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Two versions of Alex's reading goal, line for line. Red is leaving,
            green is coming in. Approve below to commit the change to the plan.
          </p>
        </header>

        <ContextStrip />

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <DiffColumn
              eyebrow="From — current plan"
              version="v2.1 · Sep 4, 2025"
              author="Aisha R."
              lines={v1Lines}
              sideTint="rgba(196,86,74,0.06)"
              borderTint="rgba(196,86,74,0.22)"
              accent="removed"
            />
            <DiffColumn
              eyebrow="To — proposed amendment"
              version="v2.2 · today, 9:14 am"
              author="Aisha R."
              lines={v2Lines}
              sideTint="rgba(58,142,96,0.06)"
              borderTint="rgba(58,142,96,0.22)"
              accent="added"
            />
          </div>
          <DecisionRail />
        </div>

        <CommentRail />
      </div>
    </div>
  );
}

function ContextStrip() {
  return (
    <section
      className="mt-6 flex flex-wrap items-center gap-4 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span className="inline-flex items-center gap-1.5">
        <GitBranch size={12} strokeWidth={1.75} />
        Section{" "}
        <span style={{ color: "var(--shell-ink)" }}>Annual goal #2 — reading</span>
      </span>
      <span>·</span>
      <span className="inline-flex items-center gap-1.5">
        <UserRound size={12} strokeWidth={1.75} />
        Drafted by{" "}
        <span style={{ color: "var(--shell-ink)" }}>Aisha R.</span>
      </span>
      <span>·</span>
      <span className="inline-flex items-center gap-1.5">
        <Clock size={12} strokeWidth={1.75} />
        Open <span style={{ color: "var(--shell-ink)" }}>4 hours</span>
      </span>
      <span className="ml-auto inline-flex items-center gap-1">
        <Circle size={6} strokeWidth={0} fill="#c4884a" />
        <span style={{ color: "#8a6a2a" }}>Awaiting team approval</span>
      </span>
    </section>
  );
}

function DiffColumn({
  eyebrow,
  version,
  author,
  lines,
  sideTint,
  borderTint,
  accent,
}: {
  eyebrow: string;
  version: string;
  author: string;
  lines: Line[];
  sideTint: string;
  borderTint: string;
  accent: "removed" | "added";
}) {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: borderTint }}
    >
      <header
        className="flex items-baseline justify-between px-4 py-3"
        style={{
          borderBottom: "1px solid var(--shell-hairline)",
          background: sideTint,
        }}
      >
        <div>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{
              color: accent === "removed" ? "#8a342a" : "#1f6f44",
            }}
          >
            {eyebrow}
          </div>
          <div className="mt-0.5 text-sm" style={{ color: "var(--shell-ink)" }}>
            {version}
          </div>
        </div>
        <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
          by {author}
        </span>
      </header>
      <pre
        className="overflow-x-auto px-3 py-3 text-[13px] leading-relaxed"
        style={{
          fontFamily: "var(--font-geist-mono)",
          color: "var(--shell-ink)",
        }}
      >
        {lines.map((l, i) => (
          <DiffLine key={i} line={l} lineNo={i + 1} />
        ))}
      </pre>
    </section>
  );
}

function DiffLine({ line, lineNo }: { line: Line; lineNo: number }) {
  const tint =
    line.kind === "removed"
      ? { bg: "rgba(196,86,74,0.10)", marker: "-", color: "#8a342a" }
      : line.kind === "added"
        ? { bg: "rgba(58,142,96,0.10)", marker: "+", color: "#1f6f44" }
        : { bg: "transparent", marker: " ", color: "var(--shell-ink)" };
  return (
    <span
      style={{
        display: "grid",
        gridTemplateColumns: "32px 14px 1fr",
        background: tint.bg,
        color: tint.color,
      }}
    >
      <span
        className="text-right pr-2"
        style={{ color: "var(--shell-muted)", opacity: 0.6 }}
      >
        {lineNo}
      </span>
      <span style={{ color: tint.color, opacity: 0.6 }}>{tint.marker}</span>
      <span>{line.text || " "}</span>
    </span>
  );
}

function DecisionRail() {
  return (
    <aside
      className="space-y-3 rounded-lg border p-4 lg:sticky lg:top-6 lg:self-start"
      style={{
        borderColor: "var(--shell-hairline)",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Decide
      </div>
      <p
        className="text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        Approve to commit v2.2 to the plan. The change appears on the family
        portal after the next save.
      </p>
      <div className="space-y-2">
        <button
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          <ThumbsUp size={13} strokeWidth={1.75} />
          Approve — commit to plan
        </button>
        <button
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border bg-white px-3 py-2 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <MessageSquareDot size={13} strokeWidth={1.75} />
          Request a change
        </button>
        <button
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border bg-white px-3 py-2 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "#8a342a" }}
        >
          <ThumbsDown size={13} strokeWidth={1.75} />
          Decline
        </button>
      </div>
      <div className="border-t pt-3 text-[11px]" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}>
        Need a notice? An amendment of this size triggers a prior written
        notice to the family.{" "}
        <Link href="/composer" className="underline" style={{ color: "var(--shell-accent)" }}>
          Open it
        </Link>
        .
      </div>
    </aside>
  );
}

function CommentRail() {
  const comments = [
    {
      id: 1,
      author: "Lena T.",
      role: "Speech-language",
      at: "today, 10:02 am",
      body:
        "The trend supports raising the aim. I'd be careful about adding the trimester-day review — it doubles the meeting load.",
    },
    {
      id: 2,
      author: "Mr. M.",
      role: "Third-grade teacher",
      at: "today, 11:14 am",
      body: "Comfortable with 70. The extra review cadence is fine on my side.",
    },
  ];
  return (
    <section className="mt-8">
      <h2
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Team discussion on this diff
      </h2>
      <ul className="mt-3 space-y-2">
        {comments.map((c) => (
          <li
            key={c.id}
            className="rounded-lg border bg-white p-3"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
              <span className="font-medium" style={{ color: "var(--shell-ink)" }}>
                {c.author}
              </span>
              <span style={{ color: "var(--shell-muted)" }}>
                {c.role} · {c.at}
              </span>
            </div>
            <p
              className="mt-1 text-sm leading-relaxed"
              style={{ color: "var(--shell-ink)" }}
            >
              {c.body}
            </p>
          </li>
        ))}
      </ul>
      <button
        className="mt-3 inline-flex items-center gap-1 text-sm font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        Add a comment
        <ChevronRight size={11} strokeWidth={1.75} />
      </button>
    </section>
  );
}
