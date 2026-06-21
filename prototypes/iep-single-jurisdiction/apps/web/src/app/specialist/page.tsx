import { classifyTriennial } from "@iep/domain/evaluations";
import {
  DeadlineTriageStrip,
  VolumeDigest,
  type DeadlineCellInput,
} from "@iep/ui";
import Link from "next/link";
import { AppShell } from "../../components/shell/app-shell";
import { PageHeader } from "../../components/shell/page-header";
import { Avatar } from "../../components/ui/avatar";
import { EmptyRow } from "../../components/ui/empty-row";
import { SectionHeader } from "../../components/ui/section-header";
import { getServices } from "../../lib/composition";
import { getCurrentPersona, requirePersonaKind } from "../../lib/persona";
import { specialistNav as nav } from "../../lib/specialist-nav";

const MS_PER_DAY = 86_400_000;
const SOON_WINDOW_DAYS = 7;

export default async function SpecialistLanding() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  // The triage strip is keyed off the specialist's *own* in-flight
  // evaluations (`conductedByPersonId === persona.personId`), per the
  // deadline-on-landing spec — the FIE 45-day clock is the specialist's
  // personal workload, not the scope-wide cohort.
  //
  // The evaluation queue + caseload sections below stay scope-bound
  // (any student visible to this persona) — they're the contextual
  // back-half of the page, not the cockpit.
  const [allEvaluations, scopedStudents, scopedEvaluations] = await Promise.all([
    services.evaluations.list(services.db),
    studentIds.length
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.evaluations.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
  ]);

  const mine = allEvaluations.filter(
    (e) => e.conductedByPersonId === persona.personId,
  );

  // Need scope-wide eligibility for triennial classification (the
  // specialist's "approaching reeval" count is per-student, not per-
  // evaluation).
  const lastEligibilityByStudent = studentIds.length
    ? await services.evaluations.listMostRecentEligibility(
        services.db,
        studentIds,
      )
    : new Map<string, Date>();

  // REED set across this specialist's in-flight evaluations.
  const mineActive = mine.filter(
    (e) => e.state !== "report_finalized" && e.state !== "eligibility_determined",
  );
  const mineWithReed = await services.evaluations.listEvaluationsWithReed(
    services.db,
    mineActive.map((e) => e.id),
  );

  const studentById = new Map(scopedStudents.map((s) => [s.id, s]));
  const now = new Date();
  const today = startOfDay(now);

  // --- Deadline derivations ----------------------------------------------
  // OBL-001 — FIE 45-school-day. Bucket the specialist's own in-flight
  // FIEs by daysUntilDue: < 0 overdue, [0, 7] this week, [8, 14] next
  // week. Triple-bucket per the spec; the prior "Due within 2 weeks"
  // collapsed three semantically distinct triage states.
  const fieInFlight = mine.filter(
    (e) =>
      e.evaluationType === "initial_fie" &&
      e.reportDueAt &&
      !e.reportFinalizedAt,
  );
  let fieOverdue = 0;
  let fieThisWeek = 0;
  let fieNextWeek = 0;
  for (const e of fieInFlight) {
    const d = daysBetween(asDate(e.reportDueAt as string | Date), today);
    if (d < 0) fieOverdue += 1;
    else if (d <= SOON_WINDOW_DAYS) fieThisWeek += 1;
    else if (d <= 14) fieNextWeek += 1;
  }

  // OBL-006 — REED before reevaluation. The procedural-violation case
  // (assessments already running, REED missing) is the strongest signal
  // because it blocks `report_finalized`; the pre-consent case is also
  // surfaced via the queue but doesn't classify as overdue here.
  const reedOutstanding = mineActive.filter(
    (e) =>
      !mineWithReed.has(e.id) &&
      (e.state === "in_progress" || e.state === "report_drafted"),
  ).length;

  // Eligibility-determined pending — finalized reports awaiting an
  // eligibility decision. Surfaced in the spec's "specialist owns"
  // list; recorded but not on the triage strip itself because the
  // four-cell budget goes to FIE + REED. Kept on the volume digest.
  const eligibilityPending = mine.filter(
    (e) =>
      e.state === "report_finalized" && e.eligibilityDeterminedAt === null,
  ).length;

  // OBL-005 — triennial reevaluation. Approaching = within 90 days of
  // the 3-year mark; the specialist sees this as a leading edge of the
  // reevaluation queue. Cohort: every student the specialist can see
  // via `IS_EVALUATING_FOR`.
  let triennialApproaching = 0;
  let triennialOverdue = 0;
  for (const [, lastEligAt] of lastEligibilityByStudent.entries()) {
    const cls = classifyTriennial(lastEligAt, today);
    if (!cls) continue;
    if (cls.band === "overdue") triennialOverdue += 1;
    else if (cls.band === "approaching") triennialApproaching += 1;
  }

  // Consent pending — surfaced on the volume digest. The triage strip
  // does not own consent (that's the parent's clock); the specialist
  // just needs awareness.
  const consentPending = mine.filter(
    (e) => e.state === "consent_pending",
  ).length;

  const inFlight = mine.filter(
    (e) =>
      e.state !== "report_finalized" && e.state !== "eligibility_determined",
  ).length;

  // Cell layout — 4 cells in a single row. Order mirrors the spec
  // (Overdue / Due this week / Due in 14 days / REED outstanding); the
  // first three split the FIE 45-day clock into actionable buckets,
  // the fourth is the gate-keeping procedural obligation that blocks
  // `report_finalized`.
  const cells: DeadlineCellInput[] = [
    {
      label: "Evaluation overdue",
      oblRef: "OBL-001",
      overdue: fieOverdue,
      href: "/specialist?filter=overdue",
      sub: "Initial full and individual evaluations past the 45-school-day deadline.",
    },
    {
      label: "Evaluation this week",
      oblRef: "OBL-001",
      overdue: 0,
      soon: fieThisWeek,
      href: "/specialist?filter=this-week",
      sub: "Reports due in the next 7 days.",
      intentOverride: fieThisWeek > 0 ? "soon" : "ok",
    },
    {
      label: "Evaluation in 14 days",
      oblRef: "OBL-001",
      overdue: 0,
      soon: fieNextWeek,
      href: "/specialist?filter=this-fortnight",
      sub: "Reports due 8–14 days out.",
      intentOverride: fieNextWeek > 0 ? "month" : "ok",
    },
    {
      label: "Data review outstanding",
      oblRef: "OBL-006",
      overdue: reedOutstanding,
      href: "/specialist/reed-queue",
      sub: "In-progress evaluations without a review of existing evaluation data (REED) on file.",
    },
  ];

  const digest: string[] = [
    `${scopedStudents.length} students you serve`,
    `${inFlight} evaluations in flight`,
    `${consentPending} consents pending`,
    `${eligibilityPending} eligibility pending`,
    `${triennialApproaching + triennialOverdue} triennials approaching`,
  ];

  // Sort scope-wide evaluations by deadline asc, nulls last; finalized
  // rows drop to the bottom regardless.
  const ordered = scopedEvaluations.slice().sort((a, b) => {
    const aFinal =
      a.state === "report_finalized" || a.state === "eligibility_determined";
    const bFinal =
      b.state === "report_finalized" || b.state === "eligibility_determined";
    if (aFinal !== bFinal) return aFinal ? 1 : -1;
    const aDue = a.reportDueAt ? asDate(a.reportDueAt).getTime() : Infinity;
    const bDue = b.reportDueAt ? asDate(b.reportDueAt).getTime() : Infinity;
    return aDue - bDue;
  });

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Specialist"
        title={`Hi, ${firstName(persona.displayName)}.`}
        description="Evaluations on your queue, data reviews (REEDs) to sign off, and the 45-school-day deadline you're tracking."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <DeadlineTriageStrip
          cells={cells}
          cols={4}
          ariaLabel="Statutory clock triage"
          linkComponent={Link}
        />
        <VolumeDigest items={digest} />
        <EvaluationQueue rows={ordered} studentById={studentById} now={now} />
        <Caseload students={scopedStudents} />
      </div>
    </AppShell>
  );
}

interface EvaluationRow {
  id: string;
  studentId: string;
  evaluationType: string;
  state: string;
  reportDueAt: string | Date | null;
  reportFinalizedAt: string | Date | null;
}

function EvaluationQueue({
  rows,
  studentById,
  now,
}: {
  rows: EvaluationRow[];
  studentById: Map<string, { givenName: string; familyName: string }>;
  now: Date;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Evaluation queue"
        subtitle={`${rows.length} ${rows.length === 1 ? "case" : "cases"} across your caseload`}
      />
      {rows.length === 0 ? (
        <EmptyRow label="No evaluations open on your caseload." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {rows.map((e) => {
            const s = studentById.get(e.studentId);
            const name = s
              ? `${s.givenName} ${s.familyName}`
              : e.studentId.slice(0, 8);
            const due = e.reportDueAt ? asDate(e.reportDueAt) : null;
            const days = due ? daysUntil(due, now) : null;
            const overdue = days !== null && days < 0;
            const soon = days !== null && days >= 0 && days <= 14;
            return (
              <li key={e.id}>
                <Link
                  href={`/specialist/evaluations/${e.id}`}
                  className="block rounded-lg border bg-white px-4 py-4 transition-colors hover:bg-[#fafaff]"
                  style={{ borderColor: "var(--shell-hairline)" }}
                >
                <div className="flex items-baseline justify-between gap-3">
                  <div
                    className="text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {name}
                  </div>
                  <EvalStateBadge state={e.state} />
                </div>
                <div
                  className="mt-1 text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {evaluationTypeLabel(e.evaluationType)}
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span
                    className="text-[11px] uppercase tracking-[0.06em]"
                    style={{
                      color: overdue
                        ? "#a13434"
                        : soon
                          ? "#7a5a17"
                          : "var(--shell-muted)",
                    }}
                  >
                    Report due
                  </span>
                  <span
                    className="font-mono text-xs tabular-nums"
                    style={{
                      color: overdue
                        ? "#a13434"
                        : soon
                          ? "#7a5a17"
                          : "var(--shell-ink)",
                    }}
                  >
                    {due
                      ? `${due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}${days !== null ? ` · ${formatDays(days)}` : ""}`
                      : "not set"}
                  </span>
                </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Caseload({
  students,
}: {
  students: {
    id: string;
    givenName: string;
    familyName: string;
    grade: string | null;
  }[];
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Caseload"
        subtitle={`${students.length} ${students.length === 1 ? "student" : "students"} you serve`}
      />
      {students.length === 0 ? (
        <EmptyRow label="No students assigned to your caseload yet." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {students.map((s, i) => (
            <li
              key={s.id}
              className="flex items-center gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <Avatar name={s.givenName + " " + s.familyName} />
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm font-medium"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {s.givenName} {s.familyName}
                </div>
                <div
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  Grade {s.grade ?? "—"}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EvalStateBadge({ state }: { state: string }) {
  const { label, bg, color } = evalStatePresentation(state);
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: bg, color }}
    >
      {label}
    </span>
  );
}

function evalStatePresentation(state: string): {
  label: string;
  bg: string;
  color: string;
} {
  switch (state) {
    case "consent_pending":
      return { label: "Consent pending", bg: "#fbf3e0", color: "#7a5a17" };
    case "in_progress":
      return { label: "In progress", bg: "#eef0fb", color: "var(--shell-accent)" };
    case "report_drafted":
      return { label: "Report drafted", bg: "#eef0fb", color: "var(--shell-accent)" };
    case "report_finalized":
      return { label: "Report finalized", bg: "#eaf7f0", color: "#1f6b3a" };
    case "eligibility_determined":
      return { label: "Eligibility set", bg: "#eaf7f0", color: "#1f6b3a" };
    default:
      return { label: state, bg: "#f0f0f3", color: "var(--shell-muted)" };
  }
}

function evaluationTypeLabel(t: string): string {
  switch (t) {
    case "initial_fie":
      return "Initial full and individual evaluation";
    case "reevaluation":
      return "Reevaluation";
    case "section_504_evaluation":
      return "Section 504 evaluation";
    default:
      return t.replaceAll("_", " ");
  }
}


function asDate(d: string | Date): Date {
  if (d instanceof Date) return d;
  // Date columns serialize as YYYY-MM-DD; normalize to UTC midnight so
  // the diff arithmetic doesn't drift across timezones.
  return new Date(`${d}T00:00:00Z`);
}

function startOfDay(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

function daysUntil(target: Date, now: Date): number {
  const diff = target.getTime() - now.getTime();
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

function daysBetween(target: Date, today: Date): number {
  return Math.floor((target.getTime() - today.getTime()) / MS_PER_DAY);
}

function formatDays(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "1 day";
  if (days === -1) return "1 day overdue";
  if (days < 0) return `${Math.abs(days)} days overdue`;
  return `${days} days`;
}

function firstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] ?? displayName;
}
