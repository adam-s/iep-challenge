// Transition planning — the student is the protagonist. A calmer
// canvas than the teacher composer, single column for the interview,
// four domain cards (work / more school / life skills / community)
// with one goal each, and a course-of-study planner that maps the
// next four years. The chrome stays plain-language; the regulation
// citation ("transition services") is tucked under a disclosure.

import Link from "next/link";
import {
  ArrowRight,
  Backpack,
  Bus,
  ChevronRight,
  GraduationCap,
  Heart,
  Quote,
  ScrollText,
  Sparkles,
  Star,
  Sun,
  UserRound,
} from "lucide-react";
import {
  transitionAnswers,
  transitionCourseOfStudy,
  transitionDomains,
  transitionStudent,
  type TransitionDomain,
} from "@/lib/sample-data";

const domainIcon: Record<TransitionDomain["key"], typeof Backpack> = {
  employment: Backpack,
  education: GraduationCap,
  "independent-living": Bus,
  community: Sun,
};

export default function TransitionPage() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)]" style={{ background: "#fcfaf7" }}>
      <div className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10">
        <Hero />
        <LiftQuestionCard />
        <Interview />
        <Postsecondary />
        <CourseOfStudy />
        <RightsAndCitation />
      </div>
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
        The legacy app shipped a structured 10-issue transition checklist
        (OBL-030); apps/web has not yet lifted it. This page reframes the same
        artifact as a student-voice interview. Decision before lift:{" "}
        <span style={{ fontWeight: 500 }}>replace</span> the shipped checklist
        with this framing, or{" "}
        <span style={{ fontWeight: 500 }}>coexist</span> as two renderings of
        the same data (gated by audience). See{" "}
        <span className="font-mono">LIFT-INVENTORY.md</span> § Open question.
      </p>
    </aside>
  );
}

function Hero() {
  return (
    <header>
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        <Star size={11} strokeWidth={1.75} />
        Transition planning
      </div>
      <h1
        className="mt-1 font-semibold tracking-tight"
        style={{ fontSize: 30, color: "var(--shell-ink)", letterSpacing: -0.5 }}
      >
        {transitionStudent.fullName}'s plan, in her words.
      </h1>
      <p
        className="mt-2 max-w-2xl text-[16px] leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Maya is {transitionStudent.age}. From this year onward, the plan is
        about where she's going. The interview below shapes the goals; the
        goals shape the next four years of courses.
      </p>
      <div
        className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        <span className="inline-flex items-center gap-1.5">
          <UserRound size={12} strokeWidth={1.75} />
          {transitionStudent.grade} · {transitionStudent.setting}
        </span>
        <span>·</span>
        <span>Case manager · {transitionStudent.caseManagerShortName}</span>
        <span>·</span>
        <span>Next meeting · {transitionStudent.meetingDate}</span>
      </div>
    </header>
  );
}

function Interview() {
  return (
    <section className="mt-10">
      <h2
        className="font-semibold tracking-tight"
        style={{ fontSize: 22, color: "var(--shell-ink)" }}
      >
        Maya's interview
      </h2>
      <p className="mt-1 text-sm" style={{ color: "var(--shell-muted)" }}>
        Conducted in person on Tuesday. Sam typed; Maya reviewed and
        approved.
      </p>
      <ol className="mt-4 space-y-4">
        {transitionAnswers.map((a) => (
          <li
            key={a.id}
            className="rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="inline-flex items-baseline gap-2 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              <Quote size={11} strokeWidth={1.75} />
              Prompt
            </div>
            <p
              className="mt-1 max-w-prose text-sm leading-relaxed"
              style={{ color: "var(--shell-ink)" }}
            >
              {a.prompt}
            </p>
            <div
              className="mt-4 rounded-md border-l-2 pl-4"
              style={{ borderColor: "var(--shell-accent)" }}
            >
              <div
                className="text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ color: "var(--shell-accent)" }}
              >
                Maya said
              </div>
              <p
                className="mt-1 max-w-prose text-[17px] leading-relaxed"
                style={{ color: "var(--shell-ink)" }}
              >
                {a.byStudent}
              </p>
            </div>
            {a.followUp ? (
              <p
                className="mt-3 max-w-prose text-xs leading-relaxed"
                style={{ color: "var(--shell-muted)" }}
              >
                <Sparkles
                  size={11}
                  strokeWidth={1.75}
                  style={{
                    display: "inline-block",
                    verticalAlign: "-1px",
                    color: "var(--shell-accent)",
                  }}
                />{" "}
                {a.followUp}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
      <button
        className="mt-4 inline-flex items-center gap-1 text-sm font-medium"
        style={{ color: "var(--shell-accent)" }}
      >
        + Add another prompt
      </button>
    </section>
  );
}

function Postsecondary() {
  return (
    <section className="mt-12">
      <h2
        className="font-semibold tracking-tight"
        style={{ fontSize: 22, color: "var(--shell-ink)" }}
      >
        The four paths the plan covers
      </h2>
      <p className="mt-1 text-sm" style={{ color: "var(--shell-muted)" }}>
        For each, one annual goal Maya helped draft + the supports that get
        her there.
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {transitionDomains.map((d) => (
          <li key={d.key}>
            <DomainCard domain={d} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function DomainCard({ domain }: { domain: TransitionDomain }) {
  const Icon = domainIcon[domain.key];
  return (
    <article
      className="flex h-full flex-col gap-3 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-center gap-2">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-md"
          style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
        >
          <Icon size={15} strokeWidth={1.75} />
        </span>
        <h3 className="text-[17px] font-semibold tracking-tight" style={{ color: "var(--shell-ink)" }}>
          {domain.label}
        </h3>
      </header>
      <p
        className="text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {domain.blurb}
      </p>
      <div>
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Annual goal
        </div>
        <p
          className="mt-1 text-[15px] leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          {domain.goal}
        </p>
      </div>
      <div
        className="mt-auto grid grid-cols-1 gap-y-1 border-t pt-3 text-xs"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
      >
        <div>
          <span>Service — </span>
          <span style={{ color: "var(--shell-ink)" }}>{domain.service}</span>
        </div>
        {domain.agency !== "—" ? (
          <div>
            <span>Partner — </span>
            <span style={{ color: "var(--shell-ink)" }}>{domain.agency}</span>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function CourseOfStudy() {
  return (
    <section className="mt-12">
      <h2
        className="font-semibold tracking-tight"
        style={{ fontSize: 22, color: "var(--shell-ink)" }}
      >
        Maya's course of study
      </h2>
      <p className="mt-1 text-sm" style={{ color: "var(--shell-muted)" }}>
        A rough four-year arc. It changes as Maya's interests change — that's
        the point.
      </p>
      <ol
        className="mt-4 overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {transitionCourseOfStudy.map((g, i) => (
          <li
            key={g.grade}
            className="flex items-baseline gap-4 px-5 py-3"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
              background: i === 0 ? "#fafaff" : "#ffffff",
            }}
          >
            <span
              className="font-mono text-sm shrink-0 w-32"
              style={{
                color: i === 0 ? "var(--shell-accent)" : "var(--shell-muted)",
              }}
            >
              Grade {g.grade}
            </span>
            <span
              className="text-[15px] leading-snug"
              style={{ color: "var(--shell-ink)" }}
            >
              {g.focus}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function RightsAndCitation() {
  return (
    <section className="mt-12 mb-6">
      <div
        className="rounded-lg border p-5"
        style={{
          borderColor: "rgba(94,106,210,0.32)",
          background: "#fafaff",
        }}
      >
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          <Heart size={11} strokeWidth={1.75} />
          Maya's role grows from here
        </div>
        <p
          className="mt-2 max-w-prose text-[15px] leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          Starting now, Maya is invited to her own planning meetings. At
          age 17, the team will talk with her about what happens at 18 — the
          rights that transfer from family to her, and her right to keep
          asking the team to keep her family in the room.
        </p>
        <Link
          href="/family/meeting-prep"
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          Help Maya prepare for the meeting
          <ArrowRight size={12} strokeWidth={2} />
        </Link>
      </div>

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
          <ScrollText size={11} strokeWidth={1.75} />
          Where does this requirement come from?
        </summary>
        <div
          className="border-t px-3 py-3"
          style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
        >
          <div
            className="font-mono text-[11px]"
            style={{ color: "var(--shell-muted)" }}
          >
            34 CFR § 300.320(b) — Transition services
          </div>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{
              color: "var(--shell-ink)",
              fontFamily: "var(--font-geist-mono)",
            }}
          >
            Beginning not later than the first IEP to be in effect when the
            child turns 16, or younger if determined appropriate by the IEP
            Team, and updated annually, thereafter, the IEP must include —
            (1) Appropriate measurable postsecondary goals based upon
            age-appropriate transition assessments related to training,
            education, employment, and, where appropriate, independent living
            skills; and (2) The transition services (including courses of
            study) needed to assist the child in reaching those goals.
          </p>
        </div>
      </details>
    </section>
  );
}
