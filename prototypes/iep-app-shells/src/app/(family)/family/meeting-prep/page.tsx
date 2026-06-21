// Meeting prep — the corridor before the courtyard. The family arrives
// having read this page, not having read it. Purpose, who's there, what
// the agenda looks like, decisions on the table, suggested questions,
// documents to glance at, parent rights — all in plain language with
// the citation tucked under a disclosure.

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  Clock,
  HelpCircle,
  MapPin,
  ScrollText,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { familyMeetings, type FamilyMeeting } from "@/lib/sample-data";

export default function FamilyMeetingPrepPage() {
  const meeting = familyMeetings[0]!;
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-10">
      <Crumbs />
      <Hero meeting={meeting} />
      <PurposeSection meeting={meeting} />
      <WhoSection meeting={meeting} />
      <AgendaSection meeting={meeting} />
      <DecisionsSection meeting={meeting} />
      <QuestionsSection meeting={meeting} />
      <DocumentsSection meeting={meeting} />
      <RightsSection meeting={meeting} />
      <ConfirmFooter meeting={meeting} />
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
        href="/family"
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        Home
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>Meeting prep</span>
    </nav>
  );
}

function Hero({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <header
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="px-5 py-5 md:px-8 md:py-7"
        style={{ background: "#fafaff", borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          <Sparkles size={11} strokeWidth={1.75} />
          Meeting prep
        </div>
        <h1
          className="mt-2 font-semibold tracking-tight"
          style={{ fontSize: 28, color: "var(--shell-ink)", letterSpacing: -0.5 }}
        >
          {meeting.title}
        </h1>
        <div
          className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
          style={{ color: "var(--shell-ink)" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <CalendarCheck size={13} strokeWidth={1.75} style={{ color: "var(--shell-accent)" }} />
            {meeting.when}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
            Conference room B
          </span>
          <span
            className="inline-flex items-center gap-1.5"
            style={{ color: "var(--shell-accent)" }}
          >
            <Video size={13} strokeWidth={1.75} />
            Join online
          </span>
        </div>
      </div>
      <div className="px-5 py-3 md:px-8 md:py-4 text-sm" style={{ color: "var(--shell-muted)" }}>
        About 60 minutes. You can leave any time. Nothing has to be decided in the room.
      </div>
    </header>
  );
}

function PurposeSection({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <section className="mt-8">
      <SectionTitle>Why we're meeting</SectionTitle>
      <p
        className="mt-3 max-w-prose text-[16px] leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {meeting.purpose}
      </p>
    </section>
  );
}

function WhoSection({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <section className="mt-8">
      <SectionTitle icon={<Users size={13} strokeWidth={1.75} />}>
        Who'll be there
      </SectionTitle>
      <ul
        className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-lg border bg-white sm:grid-cols-2"
        style={{ borderColor: "var(--shell-hairline)", background: "var(--shell-hairline)" }}
      >
        {meeting.whoAttending.map((p) => (
          <li
            key={p.name}
            className="flex items-center gap-3 bg-white px-4 py-3"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              {p.initials}
            </span>
            <div>
              <div
                className="text-sm font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {p.name}
              </div>
              <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
                {p.role}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AgendaSection({ meeting }: { meeting: FamilyMeeting }) {
  const total = meeting.agenda.reduce((acc, a) => acc + a.minutes, 0);
  return (
    <section className="mt-8">
      <SectionTitle icon={<Clock size={13} strokeWidth={1.75} />}>
        How we'll spend the time
        <span className="ml-2 font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
          {total} min
        </span>
      </SectionTitle>
      <ol
        className="mt-3 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {meeting.agenda.map((a, i) => (
          <li
            key={a.label}
            className="flex flex-col gap-1 px-5 py-4 md:flex-row md:items-start md:gap-4"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <span
              className="font-mono text-xs shrink-0 md:w-12 md:pt-0.5"
              style={{ color: "var(--shell-muted)" }}
            >
              {a.minutes} min
            </span>
            <div className="min-w-0 flex-1">
              <div
                className="text-[15px] font-medium leading-snug"
                style={{ color: "var(--shell-ink)" }}
              >
                {a.label}
              </div>
              <p
                className="mt-1 text-sm leading-relaxed"
                style={{ color: "var(--shell-muted)" }}
              >
                {a.note}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function DecisionsSection({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <section className="mt-8">
      <SectionTitle>What's on the table</SectionTitle>
      <p className="mt-2 text-sm" style={{ color: "var(--shell-muted)" }}>
        These are the questions the team would like to land. Nothing is decided yet.
      </p>
      <ul className="mt-3 space-y-2">
        {meeting.decisionsOnTheTable.map((d) => (
          <li
            key={d}
            className="flex items-start gap-2.5 text-[15px] leading-relaxed"
            style={{ color: "var(--shell-ink)" }}
          >
            <span
              aria-hidden
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: "var(--shell-accent)" }}
            />
            {d}
          </li>
        ))}
      </ul>
    </section>
  );
}

function QuestionsSection({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <section className="mt-8">
      <SectionTitle icon={<HelpCircle size={13} strokeWidth={1.75} />}>
        Questions you might want to bring
      </SectionTitle>
      <p className="mt-2 text-sm" style={{ color: "var(--shell-muted)" }}>
        Borrow these — or write your own.
      </p>
      <ul
        className="mt-3 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {meeting.suggestedQuestions.map((q, i) => (
          <li
            key={q}
            className="flex items-center justify-between gap-3 px-5 py-3"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <span
              className="text-[15px] leading-relaxed"
              style={{ color: "var(--shell-ink)" }}
            >
              {q}
            </span>
            <button
              className="shrink-0 rounded-md border bg-white px-2.5 py-1 text-xs"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-muted)",
              }}
            >
              Save for me
            </button>
          </li>
        ))}
      </ul>
      <button
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        + Add my own question
      </button>
    </section>
  );
}

function DocumentsSection({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <section className="mt-8">
      <SectionTitle>Worth a glance before the meeting</SectionTitle>
      <ul className="mt-3 space-y-2">
        {meeting.preReadDocuments.map((d) => (
          <li
            key={d.label}
            className="flex items-start gap-3 rounded-lg border bg-white px-5 py-3"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <span
              aria-hidden
              className="mt-1 inline-block h-6 w-5 shrink-0 rounded-sm"
              style={{ background: "#eef0fb", border: "1px solid #d6d9eb" }}
            />
            <div className="flex-1">
              <div
                className="text-sm font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {d.label}
              </div>
              <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
                {d.summary}
              </div>
            </div>
            <ArrowRight
              size={13}
              strokeWidth={1.75}
              style={{ color: "var(--shell-accent)" }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function RightsSection({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <section className="mt-8">
      <SectionTitle icon={<ScrollText size={13} strokeWidth={1.75} />}>
        Your rights, in plain language
      </SectionTitle>
      <p
        className="mt-3 max-w-prose text-[15px] leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {meeting.rightsReminder}
      </p>
      {meeting.citation ? (
        <details
          className="group mt-3 rounded-md border bg-white"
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
            The relevant regulation
          </summary>
          <div
            className="border-t px-3 py-2"
            style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
          >
            <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
              {meeting.citation.title}
            </div>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{
                color: "var(--shell-ink)",
                fontFamily: "var(--font-geist-mono)",
              }}
            >
              {meeting.citation.body}
            </p>
          </div>
        </details>
      ) : null}
    </section>
  );
}

function ConfirmFooter({ meeting }: { meeting: FamilyMeeting }) {
  return (
    <footer
      className="mt-10 flex flex-col gap-3 rounded-lg border p-5 md:flex-row md:items-center md:justify-between"
      style={{ borderColor: "var(--shell-hairline)", background: "#fafaff" }}
    >
      <div>
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Can you make it?
        </div>
        <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
          Either way, the meeting can be rescheduled. {meeting.whoAttending[0]!.name.split(" ")[0]} will follow up.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="rounded-md border bg-white px-3 py-2 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          I can't make it
        </button>
        <button
          className="rounded-md border bg-white px-3 py-2 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          Bring an advocate
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          I'll be there
          <ArrowRight size={12} strokeWidth={2} />
        </button>
      </div>
    </footer>
  );
}

function SectionTitle({
  children,
  icon,
}: {
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <h2
      className="inline-flex items-center gap-2 font-semibold tracking-tight"
      style={{ fontSize: 18, color: "var(--shell-ink)" }}
    >
      {icon ? <span style={{ color: "var(--shell-accent)" }}>{icon}</span> : null}
      {children}
    </h2>
  );
}
