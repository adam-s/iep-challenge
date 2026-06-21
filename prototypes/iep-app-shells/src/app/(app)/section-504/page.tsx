// 504 plan composer — the general-ed cousin of the IEP composer.
// Smaller surface: no specially designed instruction, just
// accommodations and a review schedule. Different chrome from the
// IEP composer to signal "this is lighter — but still a plan."
//
// Route is /section-504 (not /504) to avoid Next.js routing
// gotchas with all-numeric segments.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Edit3,
  FilePenLine,
  Plus,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { section504Plan } from "@/lib/sample-data";

export default function Section504Page() {
  return (
    <div>
      <PageHeader
        eyebrow="504 plan"
        title="Accommodations, on one page."
        description="A 504 plan stays focused: what's affected, what the classroom changes, when we check back in. Lighter than an IEP — and still a plan."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <FilePenLine size={13} strokeWidth={1.75} />
            Send to family for signature
            <ArrowRight size={12} strokeWidth={2} />
          </button>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-5 md:px-8 md:py-6">
        <Crumbs />
        <StudentCard />
        <ConcernCard />
        <ActivitiesCard />
        <AccommodationsCard />
        <ReviewCard />
        <FootnoteCitation />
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
        {section504Plan.shortName} · 504 plan
      </span>
    </nav>
  );
}

function StudentCard() {
  return (
    <section
      className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-2.5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <span
        className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium text-white"
        style={{ background: "var(--shell-accent)" }}
      >
        {section504Plan.shortName
          .split(" ")
          .map((s) => s[0])
          .join("")}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          {section504Plan.fullName}
        </div>
        <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
          {section504Plan.grade} · {section504Plan.building} ·{" "}
          <span className="font-mono">{section504Plan.caseNumber}</span>
        </div>
      </div>
      <span
        className="ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider"
        style={{ background: "rgba(58,142,96,0.12)", color: "#1f6f44" }}
      >
        Active
      </span>
      <span
        className="text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        Effective {section504Plan.effectiveFrom}
      </span>
    </section>
  );
}

function ConcernCard() {
  return (
    <section
      className="mt-5 rounded-lg border bg-white p-5 md:p-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 20, color: "var(--shell-ink)", letterSpacing: -0.2 }}
        >
          What this plan is for
        </h2>
        <button
          className="inline-flex items-center gap-1 text-xs"
          style={{ color: "var(--shell-accent)" }}
        >
          <Edit3 size={11} strokeWidth={1.75} />
          Edit
        </button>
      </div>
      <p
        className="mt-2 max-w-prose text-[15px] leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {section504Plan.primaryConcern}
      </p>
    </section>
  );
}

function ActivitiesCard() {
  return (
    <section
      className="mt-5 rounded-lg border bg-white p-5 md:p-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <h2
        className="font-semibold tracking-tight"
        style={{ fontSize: 20, color: "var(--shell-ink)", letterSpacing: -0.2 }}
      >
        Areas of life this affects
      </h2>
      <p
        className="mt-1 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        Picked from the major-life-activities list. The plan documents at
        least one.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {section504Plan.majorLifeActivities.map((a) => (
          <li
            key={a}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              background: "#fafaff",
              color: "var(--shell-ink)",
            }}
          >
            <ShieldCheck size={11} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
            {a}
          </li>
        ))}
        <li>
          <button
            className="inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            <Plus size={11} strokeWidth={1.75} />
            Add another
          </button>
        </li>
      </ul>
    </section>
  );
}

function AccommodationsCard() {
  return (
    <section
      className="mt-5 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-4 md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 20, color: "var(--shell-ink)", letterSpacing: -0.2 }}
          >
            Accommodations
          </h2>
          <p
            className="mt-0.5 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            What the classroom does, not what Rae has to do extra.
          </p>
        </div>
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Plus size={11} strokeWidth={1.75} />
          Add accommodation
        </button>
      </header>
      <ul>
        {section504Plan.accommodations.map((a, i) => (
          <li
            key={a.id}
            className="px-5 py-4 md:px-6"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <div className="flex items-start gap-3">
              <span
                className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
              >
                <CheckCircle2 size={12} strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <span
                    className="text-[15px] font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {a.label}
                  </span>
                  <span
                    className="text-xs"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {a.where}
                  </span>
                </div>
                <p
                  className="mt-1 max-w-prose text-sm leading-relaxed"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {a.detail}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  className="rounded-md border bg-white p-1.5"
                  style={{
                    borderColor: "var(--shell-hairline)",
                    color: "var(--shell-muted)",
                  }}
                  aria-label="Edit"
                >
                  <Edit3 size={11} strokeWidth={1.75} />
                </button>
                <button
                  className="rounded-md border bg-white p-1.5"
                  style={{
                    borderColor: "var(--shell-hairline)",
                    color: "var(--shell-muted)",
                  }}
                  aria-label="Remove"
                >
                  <Trash2 size={11} strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReviewCard() {
  return (
    <section
      className="mt-5 rounded-lg border p-5 md:p-6"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
      }}
    >
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        <CalendarClock size={11} strokeWidth={1.75} />
        Review schedule
      </div>
      <div
        className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-1"
        style={{ color: "var(--shell-ink)" }}
      >
        <span className="text-[15px]">
          Annual review on{" "}
          <span className="font-mono">{section504Plan.reviewOn}</span>
        </span>
      </div>
      <p
        className="mt-2 max-w-prose text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {section504Plan.reviewNotes}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Sparkles size={12} strokeWidth={1.75} />
          Add interim check-in
        </button>
        <button
          className="text-sm"
          style={{ color: "var(--shell-muted)" }}
        >
          Request an early review
        </button>
      </div>
    </section>
  );
}

function FootnoteCitation() {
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
        How is this different from an IEP?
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
          <span style={{ color: "var(--shell-muted)" }}>
            Section 504 of the Rehabilitation Act of 1973 — 29 U.S.C. § 794
            (implementing regs at 34 CFR Part 104).
          </span>
        </p>
        <p
          className="mt-2 max-w-prose text-xs leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          A 504 plan provides accommodations for a student with a physical or
          mental impairment that substantially limits a major life activity.
          Unlike an IEP, it does not include specially designed instruction
          or measurable annual goals. If the team determines specialised
          instruction is needed, the right path is referral for an IEP under
          IDEA.
        </p>
      </div>
    </details>
  );
}
