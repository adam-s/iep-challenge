import type {
  Section504Accommodation,
  Section504SafeguardsState,
} from "@iep/domain/section504";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ScrollText,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { adminNav } from "../../../../lib/admin-nav";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { SafeguardsCard } from "./safeguards-card";
import { SchedulingActions } from "./scheduling-actions";

// §504 plan detail (read mode). Lifts the prototype's StudentCard +
// ConcernCard + ActivitiesCard + AccommodationsCard + ReviewCard +
// FootnoteCitation composition onto the admin shell, bound to the real
// section504 queries. Read-only this cycle — composer + reevaluation +
// annual-review workflows land in cycles 3 / 4 / 5.

const MS_PER_DAY = 86_400_000;
const REEVAL_WARN_DAYS = 90;
const REVIEW_WARN_DAYS = 30;

export default async function Section504DetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const { id: planId } = await params;
  const services = await getServices();
  const plan = await services.section504.get(services.db, planId);
  if (!plan) notFound();

  const [student, peopleNeeded] = await Promise.all([
    services.students.getStudent(services.db, plan.studentId),
    (async () => {
      const ids = new Set<string>();
      for (const m of plan.placementCommittee) ids.add(m.personId);
      if (plan.coordinatorPersonId) ids.add(plan.coordinatorPersonId);
      return ids.size > 0
        ? services.directory.listUsersById(services.db, Array.from(ids))
        : [];
    })(),
  ]);
  if (!student) notFound();
  const nameById = new Map(
    peopleNeeded.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  const studentName = `${student.givenName} ${student.familyName}`.trim();
  const coordinatorName = plan.coordinatorPersonId
    ? (nameById.get(plan.coordinatorPersonId) ?? "Unknown")
    : null;

  const todayIso = new Date().toISOString().slice(0, 10);
  const today = new Date(todayIso);

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · §504"
        title={`${studentName} · 504 plan`}
        description="Read-only view of the active plan. Editing, reevaluation, and annual review land on this surface as separate workflows."
      />
      <div className="mx-auto max-w-3xl px-4 py-5 md:px-8 md:py-6">
        <Crumbs studentName={studentName} />
        <StudentCard
          studentName={studentName}
          grade={student.grade}
          effectiveAt={plan.effectiveAt}
        />
        <ConcernCard handicapBasis={plan.handicapBasis} />
        <ActivitiesCard activity={plan.majorLifeActivityLimited} />
        <AccommodationsCard accommodations={plan.accommodations} />
        <ReviewCard
          effectiveAt={plan.effectiveAt}
          nextAnnualReviewAt={plan.nextAnnualReviewAt}
          nextReevaluationDueAt={plan.nextReevaluationDueAt}
          today={today}
        />
        <SchedulingActions
          planId={plan.id}
          todayIso={todayIso}
          nextReevaluationDueAt={plan.nextReevaluationDueAt}
          nextAnnualReviewAt={plan.nextAnnualReviewAt}
        />
        <SafeguardsCard
          planId={plan.id}
          initial={
            ((plan.metadata as Record<string, unknown>)
              .safeguardsNotices as Section504SafeguardsState | undefined) ??
            null
          }
        />
        <CommitteeCard
          committee={plan.placementCommittee}
          nameById={nameById}
          coordinatorName={coordinatorName}
        />
        <FootnoteCitation />
      </div>
    </AppShell>
  );
}

function Crumbs({ studentName }: { studentName: string }) {
  return (
    <nav
      className="mb-3 flex items-center gap-1.5 text-sm"
      style={{ color: "var(--shell-muted)" }}
    >
      <a
        href="/admin/section-504"
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        §504 plans
      </a>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>
        {studentName}
      </span>
    </nav>
  );
}

function StudentCard({
  studentName,
  grade,
  effectiveAt,
}: {
  studentName: string;
  grade: string | null;
  effectiveAt: string;
}) {
  const initials = studentName
    .split(/\s+/)
    .filter(Boolean)
    .map((s) => s[0])
    .join("")
    .slice(0, 2);
  return (
    <section
      className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-2.5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <span
        aria-hidden
        className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium text-white"
        style={{ background: "var(--shell-accent)" }}
      >
        {initials}
      </span>
      <div className="min-w-0">
        <div
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {studentName}
        </div>
        <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
          {grade ? `Grade ${grade}` : "Grade unset"}
        </div>
      </div>
      <span
        className="ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider"
        style={{ background: "#eaf7f0", color: "#1f6b3a" }}
      >
        Active
      </span>
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Effective{" "}
        <span className="font-mono tabular-nums">{effectiveAt}</span>
      </span>
    </section>
  );
}

function ConcernCard({ handicapBasis }: { handicapBasis: string }) {
  return (
    <section
      className="mt-5 rounded-lg border bg-white p-5 md:p-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <h2
        className="font-semibold tracking-tight"
        style={{
          fontSize: 20,
          color: "var(--shell-ink)",
          letterSpacing: -0.2,
        }}
      >
        What this plan is for
      </h2>
      <p
        className="mt-2 max-w-prose text-[15px] leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {handicapBasis}
      </p>
    </section>
  );
}

function ActivitiesCard({ activity }: { activity: string }) {
  // Schema carries `majorLifeActivityLimited` as one string. If a plan
  // documents multiple activities the convention is comma-separated;
  // we split for chip rendering but tolerate the single-value case.
  const items = activity
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return (
    <section
      className="mt-5 rounded-lg border bg-white p-5 md:p-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <h2
        className="font-semibold tracking-tight"
        style={{
          fontSize: 20,
          color: "var(--shell-ink)",
          letterSpacing: -0.2,
        }}
      >
        Areas of life this affects
      </h2>
      <p className="mt-1 text-xs" style={{ color: "var(--shell-muted)" }}>
        At least one major life activity per §104.3 — the plan documents
        what's substantially limited.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((a) => (
          <li
            key={a}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              background: "#fafaff",
              color: "var(--shell-ink)",
            }}
          >
            <ShieldCheck
              size={11}
              strokeWidth={1.75}
              style={{ color: "var(--shell-accent)" }}
            />
            {a}
          </li>
        ))}
      </ul>
    </section>
  );
}

function AccommodationsCard({
  accommodations,
}: {
  accommodations: Section504Accommodation[];
}) {
  return (
    <section
      className="mt-5 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-baseline justify-between gap-3 px-5 py-4 md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{
              fontSize: 20,
              color: "var(--shell-ink)",
              letterSpacing: -0.2,
            }}
          >
            Accommodations
          </h2>
          <p
            className="mt-0.5 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            What the classroom does, not what the student has to do extra.
          </p>
        </div>
        <span
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          {accommodations.length}{" "}
          {accommodations.length === 1 ? "row" : "rows"}
        </span>
      </header>
      {accommodations.length === 0 ? (
        <div
          className="px-5 py-5 text-sm md:px-6"
          style={{ color: "var(--shell-muted)" }}
        >
          No accommodations recorded. A §504 plan needs at least one
          accommodation with a description before it can be finalized.
        </div>
      ) : (
        <ul>
          {accommodations.map((a, i) => (
            <li
              key={`${a.description}-${i}`}
              className="px-5 py-4 md:px-6"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                  style={{
                    background: "#eef0fb",
                    color: "var(--shell-accent)",
                  }}
                >
                  <CheckCircle2 size={12} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className="max-w-prose text-[15px] leading-relaxed"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {a.description}
                  </p>
                  {(a.setting || a.frequency) && (
                    <div
                      className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {a.setting && <span>· {a.setting}</span>}
                      {a.frequency && <span>· {a.frequency}</span>}
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewCard({
  effectiveAt,
  nextAnnualReviewAt,
  nextReevaluationDueAt,
  today,
}: {
  effectiveAt: string;
  nextAnnualReviewAt: string | null;
  nextReevaluationDueAt: string | null;
  today: Date;
}) {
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
      <dl className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        <ReviewItem
          label="Effective from"
          date={effectiveAt}
          today={today}
          warnDays={null}
        />
        <ReviewItem
          label="Annual review"
          subLabel="district convention"
          date={nextAnnualReviewAt}
          today={today}
          warnDays={REVIEW_WARN_DAYS}
        />
        <ReviewItem
          label="Reevaluation"
          subLabel="§104.35(d) periodic"
          date={nextReevaluationDueAt}
          today={today}
          warnDays={REEVAL_WARN_DAYS}
        />
      </dl>
    </section>
  );
}

function ReviewItem({
  label,
  subLabel,
  date,
  today,
  warnDays,
}: {
  label: string;
  subLabel?: string;
  date: string | null;
  today: Date;
  warnDays: number | null;
}) {
  let color = "var(--shell-ink)";
  let suffix: string | null = null;
  if (date && warnDays !== null) {
    const days = Math.round(
      (new Date(date).getTime() - today.getTime()) / MS_PER_DAY,
    );
    if (days < 0) {
      color = "#a8362f";
      suffix = `+${Math.abs(days)}d`;
    } else if (days <= warnDays) {
      color = "#7a5a17";
      suffix = `in ${days}d`;
    }
  }
  return (
    <div>
      <dt
        className="text-[11px] uppercase tracking-[0.08em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
        {subLabel && (
          <span className="ml-1 normal-case tracking-normal">
            · {subLabel}
          </span>
        )}
      </dt>
      <dd
        className="mt-1 font-mono text-sm tabular-nums"
        style={{ color }}
      >
        {date ?? "—"}
        {suffix && (
          <span className="ml-1 font-sans text-[10px] uppercase tracking-[0.06em]">
            {suffix}
          </span>
        )}
      </dd>
    </div>
  );
}

function CommitteeCard({
  committee,
  nameById,
  coordinatorName,
}: {
  committee: { personId: string; role?: string }[];
  nameById: Map<string, string>;
  coordinatorName: string | null;
}) {
  return (
    <section
      className="mt-5 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-baseline justify-between gap-3 px-5 py-4 md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{
              fontSize: 20,
              color: "var(--shell-ink)",
              letterSpacing: -0.2,
            }}
          >
            Placement committee
          </h2>
          <p
            className="mt-0.5 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            §104.35(c)(3) — a group of persons knowledgeable about the
            child. The finalize gate refuses fewer than two members.
          </p>
        </div>
        {coordinatorName && (
          <span
            className="inline-flex items-center gap-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            <UserCheck size={11} strokeWidth={1.75} />
            Coordinator: {coordinatorName}
          </span>
        )}
      </header>
      {committee.length === 0 ? (
        <div
          className="px-5 py-5 text-sm md:px-6"
          style={{ color: "var(--shell-muted)" }}
        >
          No committee members recorded.
        </div>
      ) : (
        <ul>
          {committee.map((m, i) => (
            <li
              key={`${m.personId}-${i}`}
              className="flex items-center gap-3 px-5 py-3 md:px-6"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                aria-hidden
                className="flex h-6 w-6 items-center justify-center rounded-md"
                style={{
                  background: "#f0f0f3",
                  color: "var(--shell-muted)",
                }}
              >
                <Users size={11} strokeWidth={1.75} />
              </span>
              <span
                className="text-sm font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {nameById.get(m.personId) ?? "Unknown person"}
              </span>
              {m.role && (
                <span
                  className="ml-auto text-[11px] uppercase tracking-[0.06em]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {m.role.replaceAll("_", " ")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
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
        style={{
          borderColor: "var(--shell-hairline)",
          background: "#fafafc",
        }}
      >
        <p
          style={{
            color: "var(--shell-ink)",
            fontFamily: "var(--font-geist-mono)",
          }}
        >
          <span style={{ color: "var(--shell-muted)" }}>
            Section 504 of the Rehabilitation Act of 1973 — 29 U.S.C. §
            794 (implementing regs at 34 CFR Part 104).
          </span>
        </p>
        <p
          className="mt-2 max-w-prose text-xs leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          A §504 plan provides accommodations for a student with a physical
          or mental impairment that substantially limits a major life
          activity. Unlike an IEP, it does not include specially designed
          instruction or measurable annual goals. If the team determines
          specialised instruction is needed, the right path is referral
          for an IEP under IDEA.
        </p>
      </div>
    </details>
  );
}
