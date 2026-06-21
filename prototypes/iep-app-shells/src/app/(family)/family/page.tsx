// Family home — the courtyard. Plain-language plan summary, goals as
// friendly cards (one progress sentence each), services, upcoming
// meeting, pending permissions, recent progress + messages. The three-
// tier taxonomy is enforced: regulation text appears only inside
// expand-to-read disclosures. Everything else is conversational.

import Link from "next/link";
import {
  ArrowRight,
  CalendarHeart,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  FileSignature,
  Info,
  Sparkles,
} from "lucide-react";
import {
  familyChildSummary,
  familyConsents,
  familyDisclosures,
  familyMeetings,
  familyRecentMessages,
  familyRecentProgress,
  type PlainGoalSummary,
} from "@/lib/sample-data";

export default function FamilyHomePage() {
  const upcoming = familyMeetings[0]!;
  const pendingConsents = familyConsents.filter((c) => !c.signed);
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <Greeting />
      <ChildHeader />
      <LiftQuestionCard />
      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <NextMeetingCard meeting={upcoming} />
        <PendingPermissionsCard count={pendingConsents.length} />
        <RecentProgressCard />
      </div>

      <GoalsSection goals={familyChildSummary.goals} />
      <ServicesSection />
      <DisclosuresSection />
      <RecentMessagesSection />
    </div>
  );
}

function Greeting() {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h1
        className="font-semibold tracking-tight"
        style={{ fontSize: 30, color: "var(--shell-ink)", letterSpacing: -0.5 }}
      >
        Hi, Elena.
      </h1>
      <span className="text-sm" style={{ color: "var(--shell-muted)" }}>
        Thursday, May 14
      </span>
    </div>
  );
}

function LiftQuestionCard() {
  return (
    <aside
      className="mt-5 rounded-md border px-4 py-3"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Open question — lift framing
      </div>
      <p
        className="mt-1 max-w-prose text-xs leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        apps/web already ships a per-child plan view under{" "}
        <span className="font-mono">/parent/...</span> and a per-goal progress
        view at <span className="font-mono">/family/progress</span>.
        This page is a single landing that summarizes both in plain language.
        Decision before lift: <span style={{ fontWeight: 500 }}>replace</span>{" "}
        the per-child page with this landing, or{" "}
        <span style={{ fontWeight: 500 }}>sit above</span> the existing views
        as a parent home. See{" "}
        <span className="font-mono">LIFT-INVENTORY.md</span> § Open question.
      </p>
    </aside>
  );
}

function ChildHeader() {
  return (
    <section
      className="mt-5 rounded-lg border bg-white p-5 md:p-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-start gap-4">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          A
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2
              className="font-semibold tracking-tight"
              style={{ fontSize: 22, color: "var(--shell-ink)" }}
            >
              {familyChildSummary.fullName}
            </h2>
            <span className="text-sm" style={{ color: "var(--shell-muted)" }}>
              {familyChildSummary.grade} · {familyChildSummary.school}
            </span>
          </div>
          <p
            className="mt-2 max-w-prose text-[15px] leading-relaxed"
            style={{ color: "var(--shell-ink)" }}
          >
            {familyChildSummary.planSummary}
          </p>
          <div
            className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            <span>
              Plan in effect since{" "}
              <span style={{ color: "var(--shell-ink)" }}>
                {familyChildSummary.planEffectiveDate}
              </span>
            </span>
            <span>
              Next yearly check-in{" "}
              <span style={{ color: "var(--shell-ink)" }}>
                {familyChildSummary.planAnnualReview}
              </span>
            </span>
            <span>
              Case manager{" "}
              <span style={{ color: "var(--shell-ink)" }}>
                {familyChildSummary.caseManagerShortName}
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function NextMeetingCard({ meeting }: { meeting: typeof familyMeetings[number] }) {
  return (
    <SatelliteCard
      eyebrow="Next meeting"
      icon={<CalendarHeart size={14} strokeWidth={1.75} />}
      title={meeting.title}
      sub={meeting.when}
      cta={{ href: "/family/meeting-prep", label: "Prepare with me" }}
      accent
    >
      <p className="text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
        Most of the meeting is about you — your questions, what you're seeing at home.
      </p>
    </SatelliteCard>
  );
}

function PendingPermissionsCard({ count }: { count: number }) {
  return (
    <SatelliteCard
      eyebrow="Pending permissions"
      icon={<FileSignature size={14} strokeWidth={1.75} />}
      title={count === 1 ? "1 to read" : `${count} to read`}
      sub="No surprises — short, plain-language asks."
      cta={{ href: "/family/consents", label: "Open inbox" }}
    >
      <ul className="space-y-1.5 text-sm">
        {familyConsents
          .filter((c) => !c.signed)
          .slice(0, 2)
          .map((c) => (
            <li
              key={c.id}
              className="flex items-baseline gap-2"
              style={{ color: "var(--shell-ink)" }}
            >
              <Circle
                size={6}
                strokeWidth={0}
                fill="#c4884a"
                style={{ flexShrink: 0, marginTop: 7 }}
              />
              <span>{c.title}</span>
            </li>
          ))}
      </ul>
    </SatelliteCard>
  );
}

function RecentProgressCard() {
  const top = familyRecentProgress[0]!;
  return (
    <SatelliteCard
      eyebrow="Recent progress"
      icon={<Sparkles size={14} strokeWidth={1.75} />}
      title={top.headline}
      sub={`From ${top.fromName} · May 9`}
      cta={{ href: "/family#goals", label: "See all goals" }}
    >
      <p className="text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
        {top.body}
      </p>
    </SatelliteCard>
  );
}

function SatelliteCard({
  eyebrow,
  icon,
  title,
  sub,
  cta,
  accent,
  children,
}: {
  eyebrow: string;
  icon: React.ReactNode;
  title: string;
  sub: string;
  cta: { href: string; label: string };
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className="flex flex-col gap-3 rounded-lg border p-5"
      style={{
        borderColor: accent ? "rgba(94,106,210,0.32)" : "var(--shell-hairline)",
        background: accent ? "#fafaff" : "#ffffff",
      }}
    >
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: accent ? "var(--shell-accent)" : "var(--shell-muted)" }}
      >
        {icon}
        {eyebrow}
      </div>
      <div>
        <div
          className="text-[17px] font-semibold leading-snug tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          {title}
        </div>
        <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
          {sub}
        </div>
      </div>
      <div className="flex-1">{children}</div>
      <Link
        href={cta.href}
        className="inline-flex items-center gap-1 text-sm font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        {cta.label} <ArrowRight size={12} strokeWidth={2} />
      </Link>
    </section>
  );
}

function GoalsSection({ goals }: { goals: PlainGoalSummary[] }) {
  return (
    <section className="mt-10" id="goals">
      <header className="flex items-baseline justify-between gap-3">
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 22, color: "var(--shell-ink)" }}
          >
            What Alex is working on
          </h2>
          <p className="mt-1 text-sm" style={{ color: "var(--shell-muted)" }}>
            Four goals from this year's plan, in plain language.
          </p>
        </div>
      </header>
      <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {goals.map((g) => (
          <li key={g.id}>
            <GoalCard goal={g} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function GoalCard({ goal }: { goal: PlainGoalSummary }) {
  const tone = progressTone(goal.progress);
  return (
    <article
      className="flex flex-col gap-3 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-baseline justify-between gap-3">
        <span
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          {goal.area}
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{ background: tone.bg, color: tone.fg }}
        >
          <tone.Icon size={11} strokeWidth={1.75} />
          {tone.label}
        </span>
      </header>
      <p
        className="text-[15px] font-medium leading-snug"
        style={{ color: "var(--shell-ink)" }}
      >
        {goal.oneLine}
      </p>
      <p className="text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
        <span style={{ color: "var(--shell-ink)" }}>This week — </span>
        {goal.thisWeek}
      </p>
      <p
        className="text-xs italic leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {goal.evidence}
      </p>
    </article>
  );
}

function progressTone(p: PlainGoalSummary["progress"]) {
  switch (p) {
    case "on-track":
      return {
        label: "On track",
        bg: "rgba(58,142,96,0.12)",
        fg: "#1f6f44",
        Icon: CheckCircle2,
      };
    case "drifting":
      return {
        label: "Watching",
        bg: "#fbf4ec",
        fg: "#8a6a2a",
        Icon: Clock,
      };
    case "off-track":
      return {
        label: "Adjusting",
        bg: "#fbeeea",
        fg: "#8a342a",
        Icon: Info,
      };
    case "starting":
      return {
        label: "Just getting started",
        bg: "#f4f4f7",
        fg: "var(--shell-muted)",
        Icon: Sparkles,
      };
  }
}

function ServicesSection() {
  return (
    <section className="mt-10">
      <header>
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 22, color: "var(--shell-ink)" }}
        >
          The support Alex gets, week to week
        </h2>
        <p className="mt-1 text-sm" style={{ color: "var(--shell-muted)" }}>
          What's in the plan, in everyday language. Schedules can shift — your case manager will tell you when they do.
        </p>
      </header>
      <ul
        className="mt-4 divide-y overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {familyChildSummary.servicesPlainLanguage.map((s) => (
          <li
            key={s.label}
            className="flex flex-col gap-1 px-5 py-4 md:flex-row md:items-baseline md:justify-between md:gap-6"
          >
            <div className="min-w-0 flex-1">
              <div
                className="text-[15px] font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {s.label}
              </div>
              <div className="text-sm" style={{ color: "var(--shell-muted)" }}>
                {s.where}
              </div>
            </div>
            <div
              className="text-sm md:max-w-xs md:text-right"
              style={{ color: "var(--shell-ink)" }}
            >
              {s.schedule}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DisclosuresSection() {
  return (
    <section className="mt-10">
      <header>
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 18, color: "var(--shell-ink)" }}
        >
          Why is this in the plan?
        </h2>
        <p className="mt-1 text-sm" style={{ color: "var(--shell-muted)" }}>
          The school is required to give you this in writing. The full regulation is here, in case you want to read it.
        </p>
      </header>
      <ul className="mt-3 space-y-3">
        {familyDisclosures.map((d) => (
          <li key={d.id}>
            <DisclosureCard disclosure={d} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function DisclosureCard({
  disclosure,
}: {
  disclosure: typeof familyDisclosures[number];
}) {
  return (
    <details
      className="group rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <summary className="flex cursor-pointer items-start gap-3 px-5 py-3 text-sm">
        <ChevronRight
          size={13}
          strokeWidth={1.75}
          className="mt-1 transition-transform group-open:rotate-90"
          style={{ color: "var(--shell-muted)" }}
        />
        <span
          className="flex-1 leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          {disclosure.preview}
        </span>
      </summary>
      <div
        className="border-t px-5 py-3"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
      >
        <div
          className="font-mono text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {disclosure.citation.title}
        </div>
        <p
          className="mt-1 text-sm leading-relaxed"
          style={{ color: "var(--shell-ink)", fontFamily: "var(--font-geist-mono)" }}
        >
          {disclosure.citation.body}
        </p>
      </div>
    </details>
  );
}

function RecentMessagesSection() {
  return (
    <section className="mt-10">
      <header className="flex items-baseline justify-between gap-3">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 18, color: "var(--shell-ink)" }}
        >
          Recent messages
        </h2>
        <Link
          href="/family/messages"
          className="inline-flex items-center gap-1 text-sm font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          Open inbox <ArrowRight size={12} strokeWidth={2} />
        </Link>
      </header>
      <ul
        className="mt-3 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {familyRecentMessages.map((m, i) => (
          <li
            key={m.id}
            className="px-5 py-3"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                {m.fromName}
              </span>
              <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
                {m.at}
              </span>
            </div>
            <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
              {m.fromRole}
            </div>
            <p
              className="mt-1 text-sm leading-relaxed"
              style={{ color: "var(--shell-ink)" }}
            >
              {m.preview}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
