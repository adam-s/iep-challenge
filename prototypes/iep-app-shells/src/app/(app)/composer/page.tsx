// IEP document composer — the plan-editing surface. Sectioned long-form
// editor with a sticky section rail, one fully-rendered section
// (PLAAFP — Present Levels), comment + revision rails on the right.
// Each section heading carries a small "Why is this required?"
// disclosure that surfaces the verbatim CFR citation; chrome stays
// plain-language with the legal alias muted as a secondary label.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  GitBranch,
  Info,
  ScrollText,
  Send,
  Sparkles,
} from "lucide-react";
import {
  composerStudent,
  plaafpDraft,
  planSections,
  type ComposerSection,
} from "@/lib/sample-data";

export default function ComposerPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
      <Crumbs />
      <ComposerHeader />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)_240px]">
        <SectionRail />
        <main className="min-w-0">
          <PlaafpSection />
          <UpcomingSections />
        </main>
        <SideRail />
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
        {composerStudent.shortName}
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>Plan composer</span>
    </nav>
  );
}

function ComposerHeader() {
  const sectionsComplete = planSections.filter((s) => s.status === "complete").length;
  return (
    <header
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="min-w-0">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            Plan composer
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
            <h1
              className="font-semibold tracking-tight"
              style={{ fontSize: 24, color: "var(--shell-ink)", letterSpacing: -0.3 }}
            >
              {composerStudent.fullName}
            </h1>
            <span
              className="font-mono text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              {composerStudent.caseNumber}
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider"
              style={{ background: "#fdf6ec", color: "#8a6a2a" }}
            >
              {composerStudent.planStatus}
            </span>
          </div>
          <div
            className="mt-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            Working from the {composerStudent.planEffective} plan · drafting
            since {composerStudent.draftSince}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <GitBranch size={13} strokeWidth={1.75} />
            View history
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            Save draft
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Send size={13} strokeWidth={1.75} />
            Send to team
            <ArrowRight size={12} strokeWidth={2} />
          </button>
        </div>
      </div>
      <div
        className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t px-5 py-2.5 text-xs md:px-6"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)", background: "#fafafc" }}
      >
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 size={11} strokeWidth={1.75} style={{ color: "#1f6f44" }} />
          <span className="font-mono">
            {sectionsComplete} / {planSections.length}
          </span>{" "}
          sections complete
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock size={11} strokeWidth={1.75} style={{ color: "#c4884a" }} />
          1 awaiting team feedback
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles size={11} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
          Auto-saved · 12 seconds ago
        </span>
      </div>
    </header>
  );
}

function SectionRail() {
  return (
    <aside className="md:sticky md:top-6 md:self-start">
      <div
        className="text-[10px] font-medium uppercase tracking-[0.12em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Sections
      </div>
      <ol className="mt-2 flex flex-col gap-px">
        {planSections.map((s, i) => (
          <li key={s.id}>
            <SectionRailItem section={s} index={i} active={s.id === "where-they-are"} />
          </li>
        ))}
      </ol>
    </aside>
  );
}

function SectionRailItem({
  section,
  index,
  active,
}: {
  section: ComposerSection;
  index: number;
  active: boolean;
}) {
  const tone = statusTone(section.status);
  return (
    <a
      href={`#${section.id}`}
      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm"
      style={{
        background: active ? "#f4f4f7" : "transparent",
        color: active ? "var(--shell-ink)" : "var(--shell-ink)",
        borderLeft: active
          ? "2px solid var(--shell-accent)"
          : "2px solid transparent",
      }}
    >
      <span
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-mono"
        style={{ background: tone.dot, color: tone.dotFg }}
      >
        {index + 1}
      </span>
      <span className="min-w-0 truncate">{section.label}</span>
    </a>
  );
}

function statusTone(s: ComposerSection["status"]) {
  switch (s) {
    case "complete":
      return { dot: "rgba(58,142,96,0.16)", dotFg: "#1f6f44", chip: "rgba(58,142,96,0.12)", chipFg: "#1f6f44", label: "Complete" };
    case "in-review":
      return { dot: "#fdf6ec", dotFg: "#8a6a2a", chip: "#fdf6ec", chipFg: "#8a6a2a", label: "In review" };
    case "draft":
      return { dot: "#eef0fb", dotFg: "var(--shell-accent)", chip: "#eef0fb", chipFg: "var(--shell-accent)", label: "Drafting" };
    case "untouched":
    default:
      return { dot: "#f4f4f7", dotFg: "var(--shell-muted)", chip: "#f4f4f7", chipFg: "var(--shell-muted)", label: "Not yet" };
  }
}

function PlaafpSection() {
  const section = planSections.find((s) => s.id === "where-they-are")!;
  const tone = statusTone(section.status);
  return (
    <section
      id="where-they-are"
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-start md:justify-between md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 22, color: "var(--shell-ink)", letterSpacing: -0.3 }}
          >
            {section.label}
          </h2>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            Sometimes called <span className="font-mono">{section.legalAlias}</span>{" "}
            · {section.summary}
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium self-start"
          style={{ background: tone.chip, color: tone.chipFg }}
        >
          <Circle size={6} strokeWidth={0} fill="currentColor" />
          {tone.label}
        </span>
      </header>

      <div className="px-5 py-5 md:px-6 md:py-6">
        <Field
          label={plaafpDraft.reading.label}
          paragraph={plaafpDraft.reading.paragraph}
          sources={plaafpDraft.reading.sources}
        />
        <Field
          label={plaafpDraft.math.label}
          paragraph={plaafpDraft.math.paragraph}
          sources={plaafpDraft.math.sources}
        />
        <Field
          label={plaafpDraft.language.label}
          paragraph={plaafpDraft.language.paragraph}
          sources={plaafpDraft.language.sources}
        />
        <Field
          label={plaafpDraft.socialEmotional.label}
          paragraph={plaafpDraft.socialEmotional.paragraph}
          sources={plaafpDraft.socialEmotional.sources}
        />

        {section.citation ? <CitationDisclosure citation={section.citation} /> : null}

        <CommentThread comments={plaafpDraft.comments} />

        <div
          className="mt-6 flex flex-wrap items-center gap-2 border-t pt-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <Sparkles size={13} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
            Suggest a tighter draft
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <CheckCircle2 size={13} strokeWidth={1.75} />
            Mark this section complete
          </button>
        </div>
      </div>
    </section>
  );
}

function Field({
  label,
  paragraph,
  sources,
}: {
  label: string;
  paragraph: string;
  sources: string[];
}) {
  return (
    <div className="mb-6 last:mb-0">
      <div className="flex items-baseline justify-between gap-2">
        <label
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          {label}
        </label>
        <button
          className="text-[11px]"
          style={{ color: "var(--shell-accent)" }}
        >
          Pull from probes
        </button>
      </div>
      <textarea
        rows={4}
        defaultValue={paragraph}
        className="mt-1 block w-full resize-none rounded-md border bg-white px-3 py-2 text-[15px] leading-relaxed outline-none"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      />
      <div
        className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]"
        style={{ color: "var(--shell-muted)" }}
      >
        <span>Source —</span>
        {sources.map((s) => (
          <span
            key={s}
            className="rounded border px-1.5 py-0.5"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
              background: "#fafafc",
            }}
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}

function CitationDisclosure({
  citation,
}: {
  citation: { title: string; body: string };
}) {
  return (
    <details
      className="group mt-4 rounded-md border bg-white"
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
        <Info size={11} strokeWidth={1.75} />
        Why is this section required?
      </summary>
      <div
        className="border-t px-3 py-2"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
          {citation.title}
        </div>
        <p
          className="mt-1 text-xs leading-relaxed"
          style={{ color: "var(--shell-ink)", fontFamily: "var(--font-geist-mono)" }}
        >
          {citation.body}
        </p>
      </div>
    </details>
  );
}

function CommentThread({
  comments,
}: {
  comments: typeof plaafpDraft.comments;
}) {
  return (
    <div className="mt-6">
      <h3
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Team comments
      </h3>
      <ul className="mt-2 space-y-2">
        {comments.map((c) => (
          <li
            key={c.id}
            className="flex items-start gap-3 rounded-md border bg-white p-3"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              {c.author
                .split(" ")
                .map((p) => p[0])
                .join("")}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                <span className="font-medium" style={{ color: "var(--shell-ink)" }}>
                  {c.author}
                </span>
                <span style={{ color: "var(--shell-muted)" }}>{c.role}</span>
                <span style={{ color: "var(--shell-muted)" }}>· {c.at}</span>
              </div>
              <p
                className="mt-1 text-sm leading-relaxed"
                style={{ color: "var(--shell-ink)" }}
              >
                {c.body}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UpcomingSections() {
  const rest = planSections.filter((s) => s.id !== "where-they-are");
  return (
    <section className="mt-6">
      <h2
        className="text-[10px] font-medium uppercase tracking-[0.12em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Up next in this plan
      </h2>
      <ul className="mt-2 space-y-2">
        {rest.map((s) => (
          <li key={s.id}>
            <SectionStub section={s} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionStub({ section }: { section: ComposerSection }) {
  const tone = statusTone(section.status);
  const href =
    section.id === "what-we-aim-for"
      ? "/composer/goal"
      : section.id === "notice"
        ? "/composer/progress-note"
        : `#${section.id}`;
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 rounded-lg border bg-white px-5 py-3 transition-colors hover:bg-[#fafafc]"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span
            className="text-[15px] font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {section.label}
          </span>
          {section.legalAlias ? (
            <span
              className="font-mono text-[10px]"
              style={{ color: "var(--shell-muted)" }}
            >
              {section.legalAlias}
            </span>
          ) : null}
        </div>
        <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
          {section.summary}
        </div>
      </div>
      <span
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
        style={{ background: tone.chip, color: tone.chipFg }}
      >
        <Circle size={6} strokeWidth={0} fill="currentColor" />
        {tone.label}
      </span>
      <ArrowRight
        size={13}
        strokeWidth={1.75}
        style={{ color: "var(--shell-accent)" }}
      />
    </Link>
  );
}

function SideRail() {
  return (
    <aside className="space-y-4 md:sticky md:top-6 md:self-start">
      <RevisionsCard />
      <RightsRail />
    </aside>
  );
}

function RevisionsCard() {
  return (
    <section
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <h3
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Recent changes
        </h3>
        <Link
          href="#"
          className="text-[11px]"
          style={{ color: "var(--shell-accent)" }}
        >
          All
        </Link>
      </header>
      <ol className="px-4 py-2">
        {plaafpDraft.revisions.map((r) => (
          <li
            key={r.id}
            className="flex items-baseline gap-2 py-1.5"
            style={{ borderBottom: "1px dashed var(--shell-hairline)" }}
          >
            <span
              className="font-mono text-[10px] shrink-0"
              style={{ color: "var(--shell-muted)", width: 52 }}
            >
              {r.at.split(",")[0]}
            </span>
            <span className="text-xs leading-snug" style={{ color: "var(--shell-ink)" }}>
              <span className="font-medium">{r.author}</span>{" "}
              <span style={{ color: "var(--shell-muted)" }}>{r.summary}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function RightsRail() {
  return (
    <section
      className="rounded-lg border p-4 text-xs leading-relaxed"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
        color: "var(--shell-muted)",
      }}
    >
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        <ScrollText size={11} strokeWidth={1.75} />
        Reminder
      </div>
      <p className="mt-2" style={{ color: "var(--shell-ink)" }}>
        The family sees the family-language version of this plan. Anything you
        write here will be summarised, not copy-pasted, on{" "}
        <Link
          href="/family"
          className="underline"
          style={{ color: "var(--shell-accent)" }}
        >
          their portal
        </Link>
        .
      </p>
    </section>
  );
}

