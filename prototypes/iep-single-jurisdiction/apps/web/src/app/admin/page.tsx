import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import {
  disciplineStateByStudentFor,
  DISCIPLINE_STATE_LABEL,
  schoolYearFor,
  type DisciplineState,
} from "@iep/domain/discipline";
import { STAFF_DISCIPLINE_STATE_INTENT, type Tone } from "@iep/domain/display";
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
import { adminNav } from "../../lib/admin-nav";
import { getServices } from "../../lib/composition";
import { getCurrentPersona, requirePersonaKind } from "../../lib/persona";

const MS_PER_DAY = 86_400_000;
const SOON_WINDOW_DAYS = 7;

export default async function AdminLanding() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const [counts, compliance, allStudents, allMeetings] = await Promise.all([
    services.atlas.counts(services.db),
    services.compliance.summarize(services.db),
    services.students.listStudents(services.db, { limit: 500 }),
    services.atlas.meetings(services.db, { limit: 200 }),
  ]);

  const studentIds = allStudents.map((s) => s.id);
  const [
    allIncidents,
    allEvaluations,
    pendingManifestations,
    openRecordsRequests,
    studentsNeedingSurrogate,
    section504Plans,
    lastEligibilityByStudent,
    annualReviewRows,
    transferOfRightsNoticed,
  ] = await Promise.all([
    studentIds.length
      ? services.discipline.listIncidentsForStudents(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.evaluations.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.discipline.listPendingManifestations(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.recordsRequests.listOpenForStudents(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.surrogate.listStudentsNeeding(services.db, studentIds)
      : Promise.resolve([]),
    services.section504.listForRegistry(services.db),
    studentIds.length
      ? services.evaluations.listMostRecentEligibility(services.db, studentIds)
      : Promise.resolve(new Map<string, Date>()),
    // District-wide annual-review pile (OBL-004). Scope is `null` because
    // the admin sees every IEP; the CM landing scopes to caseload.
    services.ieps.listWithAnnualReviewDue(services.db, { studentIds: null }),
    // Students who already have a §300.520 transfer-of-rights notice on
    // file (any status). Subtracted from the past-17 cohort below to
    // surface the OBL-018 overdue count.
    services.notices.studentIdsWithNoticeByRef(
      services.db,
      "transfer_of_rights_notice",
    ),
  ]);

  // Fold every incident through the discipline machine for the current
  // school year; bucket by student.
  const todayIso = new Date().toISOString().slice(0, 10);
  const today = new Date(todayIso);
  const currentSchoolYear = schoolYearFor(todayIso);
  const disciplineByStudent = disciplineStateByStudentFor(
    currentSchoolYear,
    allIncidents,
    defaultCalendarRegistry(),
  );
  const studentById = new Map(allStudents.map((s) => [s.id, s]));

  // District meetings in the next 14 days.
  const now = new Date();
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + 14);
  const upcoming = allMeetings
    .filter(
      (m) =>
        m.scheduledAt &&
        !m.finalizedAt &&
        m.scheduledAt >= now &&
        m.scheduledAt < horizon,
    )
    .sort((a, b) => a.scheduledAt!.getTime() - b.scheduledAt!.getTime())
    .slice(0, 8);

  // --- Deadline derivations ------------------------------------------------
  // OBL-001 — FIE 45-school-day. Source: evaluations.reportDueAt with
  // reportFinalizedAt is null. Overdue = dueAt < today; soon = dueAt within
  // SOON_WINDOW_DAYS.
  const fieInFlight = allEvaluations.filter(
    (e) => e.reportDueAt && !e.reportFinalizedAt,
  );
  const fieOverdue = fieInFlight.filter(
    (e) => daysBetween(asDate(e.reportDueAt as string | Date), today) < 0,
  ).length;
  const fieSoon = fieInFlight.filter((e) => {
    const d = daysBetween(asDate(e.reportDueAt as string | Date), today);
    return d >= 0 && d <= SOON_WINDOW_DAYS;
  }).length;

  // OBL-005 — Triennial reevaluation. classifyTriennial from @iep/domain
  // converts (lastEligibilityAt, today) into a band. Overdue + approaching
  // (within 90 days) are the two cohorts.
  let triennialOverdue = 0;
  let triennialApproaching = 0;
  for (const [, lastEligAt] of lastEligibilityByStudent.entries()) {
    const cls = classifyTriennial(lastEligAt, today);
    if (!cls) continue;
    if (cls.band === "overdue") triennialOverdue += 1;
    else if (cls.band === "approaching") triennialApproaching += 1;
  }

  // OBL-065 / OBL-067 — §504 reevaluation + annual review. Each plan
  // carries `nextReevaluationDueAt` and `nextAnnualReviewAt`. Compute the
  // worse (more-overdue / sooner-due) of the two per plan; bucket.
  let s504Overdue = 0;
  let s504Soon = 0;
  for (const plan of section504Plans) {
    const dates = [plan.nextReevaluationDueAt, plan.nextAnnualReviewAt]
      .filter((d): d is string => d !== null)
      .map((d) => daysBetween(asDate(d), today));
    if (dates.length === 0) continue;
    const min = Math.min(...dates);
    if (min < 0) s504Overdue += 1;
    else if (min <= SOON_WINDOW_DAYS) s504Soon += 1;
  }

  // OBL-018 — Transfer-of-rights at 17. Two cohorts:
  //   • soon — students within 60 days of their 17th birthday who have not
  //     yet turned 18. Leading edge of the "one year before 18" window.
  //   • overdue — students already past age 17 (and not yet 18) who have
  //     no implementation_notice with responsibilityRef =
  //     'transfer_of_rights_notice' on file. Once 17 has passed, the
  //     §300.520 notice is owed; absence = overdue.
  const ageWindowSoon = 60;
  let transferRightsSoon = 0;
  let transferRightsOverdue = 0;
  for (const s of allStudents) {
    if (!s.dob) continue;
    const dob = asDate(s.dob as string | Date);
    const seventeenth = new Date(
      Date.UTC(dob.getUTCFullYear() + 17, dob.getUTCMonth(), dob.getUTCDate()),
    );
    const eighteenth = new Date(
      Date.UTC(dob.getUTCFullYear() + 18, dob.getUTCMonth(), dob.getUTCDate()),
    );
    const daysTo17 = daysBetween(seventeenth, today);
    const daysTo18 = daysBetween(eighteenth, today);
    // Active window: anytime between 60 days before 17 and before 18.
    if (daysTo17 <= ageWindowSoon && daysTo18 >= 0) {
      transferRightsSoon += 1;
    }
    // Overdue cohort: past 17, not yet 18, no notice on file.
    if (daysTo17 < 0 && daysTo18 >= 0 && !transferOfRightsNoticed.has(s.id)) {
      transferRightsOverdue += 1;
    }
  }

  // OBL-047 — Records-request 45-day. Overdue = responseDueAt < today;
  // soon = responseDueAt within SOON_WINDOW_DAYS.
  let recordsOverdue = 0;
  let recordsSoon = 0;
  for (const r of openRecordsRequests) {
    if (!r.responseDueAt) continue;
    const d = daysBetween(r.responseDueAt, today);
    if (d < 0) recordsOverdue += 1;
    else if (d <= SOON_WINDOW_DAYS) recordsSoon += 1;
  }

  // OBL-046 — Surrogate-parent gap. Each row in `listStudentsNeeding` is
  // one student without a canonical legal party; the count is the cell.
  // We classify as `overdue` since OBL-046 demands appointment "within a
  // reasonable time" and any gap is an active obligation.
  const surrogateCount = studentsNeedingSurrogate.length;

  // OBL-058 — Manifestation determination. `listPendingManifestations`
  // returns rows with `deadlineAt`. Overdue = past deadline; soon = within
  // 3 school days (approximated as 3 calendar days for the count).
  const mdrSoonWindow = 3;
  let mdrOverdue = 0;
  let mdrSoon = 0;
  for (const m of pendingManifestations) {
    const d = daysBetween(asDate(m.deadlineAt), today);
    if (d < 0) mdrOverdue += 1;
    else if (d <= mdrSoonWindow) mdrSoon += 1;
  }

  // OBL-004 — Annual ARD 365-day review. Each IEP carries an
  // `annualReviewDueAt` set on finalize. Existing pre-lift rows hold
  // null and are excluded by the query — those students appear in the
  // "Coming soon" count we intentionally don't surface (the cell shows
  // only rows with a real due date so the triage strip stays honest).
  let annualArdOverdue = 0;
  let annualArdSoon = 0;
  for (const row of annualReviewRows) {
    const d = daysBetween(row.annualReviewDueAt, today);
    if (d < 0) annualArdOverdue += 1;
    else if (d <= SOON_WINDOW_DAYS) annualArdSoon += 1;
  }

  // OBL-014 — PWN drafts older than the per-trigger draft window. The
  // existing `compliance.summarize` rollup carries the missingNoticeCount
  // tally; expose it as the eighth cell so PWN delivery doesn't drop off
  // the cockpit.

  // Cell layout — 8 cells, ordered so the most-time-sensitive (small
  // statutory windows) come first.
  const cells: DeadlineCellInput[] = [
    {
      label: "Evaluation 45-day",
      oblRef: "OBL-001",
      overdue: fieOverdue,
      soon: fieSoon,
      href: "/admin/pipeline",
      sub: "Initial full and individual evaluation deadlines.",
    },
    {
      label: "Manifestation 10-day",
      oblRef: "OBL-058",
      overdue: mdrOverdue,
      soon: mdrSoon,
      href: "/admin/discipline",
      sub: "Determination meetings pending.",
    },
    {
      label: "Records 45-day",
      oblRef: "OBL-047",
      overdue: recordsOverdue,
      soon: recordsSoon,
      href: "/admin/records-requests",
      sub: "Open inspection requests.",
    },
    {
      label: "Surrogate gap",
      oblRef: "OBL-046",
      overdue: surrogateCount,
      href: "/admin/surrogate",
      sub: "Students without a legal party.",
    },
    {
      label: "Triennial reeval",
      oblRef: "OBL-005",
      overdue: triennialOverdue,
      soon: triennialApproaching,
      href: "/admin/pipeline",
      sub: "Three-year comprehensive cycle.",
    },
    {
      label: "§504 cycle",
      oblRef: "OBL-065/067",
      overdue: s504Overdue,
      soon: s504Soon,
      href: "/admin/section-504",
      sub: "Periodic reeval + annual review.",
    },
    {
      label: "Transfer of rights",
      oblRef: "OBL-018",
      overdue: transferRightsOverdue,
      soon: transferRightsSoon,
      href: "/admin/students",
      sub:
        transferRightsOverdue > 0
          ? "Past age 17 without §300.520 notice on file."
          : `${transferRightsSoon} students in the one-year-before-18 window.`,
      // No overdue and no notice gap → stay in the leading-edge "month"
      // intent so the cell still reads as a watch item rather than "ok"
      // when there are students approaching the window.
      intentOverride:
        transferRightsOverdue === 0 && transferRightsSoon > 0
          ? "month"
          : undefined,
    },
    {
      label: "Annual review",
      oblRef: "OBL-004",
      overdue: annualArdOverdue,
      soon: annualArdSoon,
      href: "/admin/compliance",
      sub: "365-day annual-review cycle.",
    },
  ];

  // PWN delivery cell — the prior strip carried `Missing notices` as the
  // sole deadline-flavored signal; preserve it in the volume digest along
  // with the other inventory counts.
  const digest: string[] = [
    `${counts.students} students`,
    `${counts.effectiveIepVersions} effective plans`,
    `${counts.section504Plans} §504 plans`,
    `${counts.openTransfers} open transfers`,
    `${compliance.missingNoticeCount} prior-written-notice delivery gaps`,
    `${counts.pendingManifestations} pending manifestation determinations`,
  ];

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator"
        title={`Hi, ${firstName(persona.displayName)}.`}
        description="District triage cockpit. Each cell is a statutory clock you own; the click-through goes to that clock's filtered queue."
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
        <UpcomingMeetings rows={upcoming} />
        <DisciplineCases
          schoolYear={currentSchoolYear}
          byStudent={disciplineByStudent}
          studentById={studentById}
        />
      </div>
    </AppShell>
  );
}


interface MeetingRow {
  meetingId: string;
  studentName: string;
  subtype: string;
  scheduledAt: Date | null;
}

function UpcomingMeetings({ rows }: { rows: MeetingRow[] }) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Upcoming meetings"
        subtitle="Next 14 days, district-wide"
      />
      {rows.length === 0 ? (
        <EmptyRow label="No meetings scheduled in the next two weeks." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {rows.map((m, i) => (
            <li
              key={m.meetingId}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                className="font-mono text-[11px] tabular-nums shrink-0"
                style={{ color: "var(--shell-muted)", width: 96 }}
              >
                {formatMeetingDate(m.scheduledAt)}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <span style={{ color: "var(--shell-ink)" }}>
                  {meetingSubtypeLabel(m.subtype)}
                </span>{" "}
                <span style={{ color: "var(--shell-muted)" }}>
                  · {m.studentName}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DisciplineCases({
  schoolYear,
  byStudent,
  studentById,
}: {
  schoolYear: string;
  byStudent: Map<string, DisciplineState>;
  studentById: Map<string, { givenName: string; familyName: string }>;
}) {
  const entries = Array.from(byStudent.entries());
  return (
    <section className="mt-9">
      <header className="mb-3 flex items-baseline justify-between gap-4">
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 18, color: "var(--shell-ink)" }}
          >
            Discipline cases — {schoolYear}
          </h2>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            {entries.length}{" "}
            {entries.length === 1 ? "student" : "students"} with at least one
            removal
          </p>
        </div>
        <a
          href="/admin/discipline/new"
          className="text-xs font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          + Log incident
        </a>
      </header>
      {entries.length === 0 ? (
        <EmptyRow label="No removal incidents recorded this school year." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {entries.map(([sid, state], i) => {
            const student = studentById.get(sid);
            const name = student
              ? `${student.givenName} ${student.familyName}`
              : sid.slice(0, 8);
            return (
              <li
                key={sid}
                style={{
                  borderTop:
                    i === 0 ? "none" : "1px solid var(--shell-hairline)",
                }}
              >
                <a
                  href={`/admin/discipline/students/${sid}`}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-[#f6f7fb]"
                >
                  <Avatar name={name} />
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      {name}
                    </div>
                  </div>
                  <DisciplineStateBadge state={state} />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DisciplineStateBadge({ state }: { state: DisciplineState }) {
  const tone = STAFF_DISCIPLINE_STATE_INTENT[state];
  const { bg, color } = toneColors(tone);
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: bg, color }}
    >
      {DISCIPLINE_STATE_LABEL[state]}
    </span>
  );
}

function toneColors(tone: Tone): { bg: string; color: string } {
  switch (tone) {
    case "warning":
      return { bg: "#fbf3e0", color: "#7a5a17" };
    case "success":
      return { bg: "#eaf7f0", color: "#1f6b3a" };
    case "neutral":
      return { bg: "#eef0fb", color: "var(--shell-accent)" };
    case "muted":
    default:
      return { bg: "#f0f0f3", color: "var(--shell-muted)" };
  }
}

function meetingSubtypeLabel(subtype: string): string {
  switch (subtype) {
    case "annual":
      return "Annual review";
    case "initial":
      return "Initial";
    case "reevaluation":
      return "Reevaluation";
    case "amendment":
      return "Amendment";
    case "manifestation":
      return "Manifestation determination";
    default:
      return subtype.replaceAll("_", " ");
  }
}

function formatMeetingDate(at: Date | null): string {
  if (!at) return "tbd";
  return at.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function firstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] ?? displayName;
}

function asDate(d: string | Date): Date {
  if (d instanceof Date) return d;
  // Date columns serialize as YYYY-MM-DD; normalize to UTC midnight so the
  // diff arithmetic doesn't drift across timezones.
  return new Date(`${d}T00:00:00Z`);
}

function daysBetween(target: Date, today: Date): number {
  return Math.floor((target.getTime() - today.getTime()) / MS_PER_DAY);
}
