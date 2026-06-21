// Progress note composer — quarterly per-goal notes, AI-drafted from the
// probe data the case manager already has. Each card shows: the
// AI-generated note, the evidence it was drafted from, an editable
// textarea, and a Confirm CTA. Bulk "Confirm all" at the top. A small
// preview shows how the note lands on the family portal.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Circle,
  Eye,
  Info,
  RefreshCcw,
  Send,
  Sparkles,
} from "lucide-react";
import {
  composerStudent,
  progressNoteDrafts,
  type ProgressNoteDraft,
} from "@/lib/sample-data";

export default function ProgressNotePage() {
  const confirmed = progressNoteDrafts.filter((n) => n.status === "confirmed").length;
  const total = progressNoteDrafts.length;
  return (
    <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-6">
      <Crumbs />
      <Header confirmed={confirmed} total={total} />
      <BulkBar />
      <div className="mt-5 space-y-4">
        {progressNoteDrafts.map((n) => (
          <NoteCard key={n.id} note={n} />
        ))}
      </div>
      <RegulationFootnote />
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
        href={`/students/${"alex-r"}`}
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        {composerStudent.shortName}
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>Progress notes</span>
    </nav>
  );
}

function Header({ confirmed, total }: { confirmed: number; total: number }) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          <Sparkles size={11} strokeWidth={1.75} />
          Trimester 3 · progress notes
        </div>
        <h1
          className="mt-1 font-semibold tracking-tight"
          style={{ fontSize: 26, color: "var(--shell-ink)", letterSpacing: -0.3 }}
        >
          {composerStudent.fullName}'s notes for the family
        </h1>
        <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--shell-muted)" }}>
          The drafts below were built from this trimester's probe data.
          They take about thirty seconds each to confirm. The family sees the
          confirmed versions on their portal — not the drafts.
        </p>
      </div>
      <div
        className="rounded-md border bg-white px-3 py-2 text-xs"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        <span className="font-mono" style={{ color: "var(--shell-ink)" }}>
          {confirmed} / {total}
        </span>{" "}
        confirmed
      </div>
    </header>
  );
}

function BulkBar() {
  return (
    <div
      className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "rgba(94,106,210,0.32)", background: "#fafaff" }}
    >
      <div className="flex items-center gap-2 text-sm">
        <Sparkles
          size={13}
          strokeWidth={1.75}
          style={{ color: "var(--shell-accent)" }}
        />
        <span style={{ color: "var(--shell-ink)" }}>
          Drafts ready · grounded in this trimester's probes
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <RefreshCcw size={11} strokeWidth={1.75} />
          Re-draft all
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Eye size={11} strokeWidth={1.75} />
          Preview the family view
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          <Send size={11} strokeWidth={1.75} />
          Confirm and send all
        </button>
      </div>
    </div>
  );
}

function NoteCard({ note }: { note: ProgressNoteDraft }) {
  const tone = noteTone(note.status);
  return (
    <article
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Goal area · {note.goalArea}
          </div>
          <h3
            className="mt-1 text-[18px] font-semibold tracking-tight"
            style={{ color: "var(--shell-ink)" }}
          >
            {note.oneLine}
          </h3>
        </div>
        <span
          className="inline-flex items-center gap-1 self-start rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{ background: tone.bg, color: tone.fg }}
        >
          <Circle size={6} strokeWidth={0} fill="currentColor" />
          {tone.label}
        </span>
      </header>
      <div className="px-5 py-5 md:px-6">
        <label
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Note to the family
        </label>
        <textarea
          rows={3}
          defaultValue={note.bodyDraft}
          className="mt-1 block w-full resize-none rounded-md border bg-white px-3 py-2 text-[15px] leading-relaxed outline-none"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
        <div
          className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          <span className="inline-flex items-center gap-1">
            <Sparkles size={11} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
            Draft built {note.generatedAt}
          </span>
          <span className="inline-flex items-center gap-1">
            <Info size={11} strokeWidth={1.75} />
            Evidence:{" "}
            <span style={{ color: "var(--shell-ink)" }}>{note.evidence}</span>
          </span>
        </div>

        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
            >
              <RefreshCcw size={11} strokeWidth={1.75} />
              Re-draft this one
            </button>
            <button
              className="text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              Skip for now
            </button>
          </div>
          <button
            disabled={note.status === "confirmed"}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{
              background:
                note.status === "confirmed"
                  ? "#3a8e60"
                  : "var(--shell-accent)",
              opacity: note.status === "confirmed" ? 0.85 : 1,
              cursor: note.status === "confirmed" ? "default" : "pointer",
            }}
          >
            {note.status === "confirmed" ? (
              <>
                <CheckCircle2 size={13} strokeWidth={1.75} />
                Confirmed
              </>
            ) : (
              <>
                Confirm note
                <ArrowRight size={12} strokeWidth={2} />
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

function noteTone(s: ProgressNoteDraft["status"]) {
  switch (s) {
    case "confirmed":
      return { bg: "rgba(58,142,96,0.12)", fg: "#1f6f44", label: "Confirmed" };
    case "edited":
      return { bg: "#eef0fb", fg: "var(--shell-accent)", label: "Edited" };
    case "ai-draft":
    default:
      return { bg: "#fdf6ec", fg: "#8a6a2a", label: "AI draft" };
  }
}

function RegulationFootnote() {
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
        Why is this report required?
      </summary>
      <div
        className="border-t px-3 py-2"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
          34 CFR § 300.320(a)(3)
        </div>
        <p
          className="mt-1 text-xs leading-relaxed"
          style={{ color: "var(--shell-ink)", fontFamily: "var(--font-geist-mono)" }}
        >
          A description of how the child's progress toward meeting the annual
          goals will be measured; and when periodic reports on the progress the
          child is making toward meeting the annual goals will be provided…
        </p>
      </div>
    </details>
  );
}
