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
import { teacherNav as nav } from "../../lib/teacher-nav";

export default async function TeacherLanding() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  // The teacher landing pulls four kinds of data:
  //   1. Roster: students enrolled in any section the teacher teaches
  //      (derived via TEACHES → ENROLLED_IN in deriveVisibility) plus
  //      any student whose IEP the teacher is RESPONSIBLE_FOR.
  //   2. Meetings: scope-filtered by iepVersionIds the teacher implements.
  //   3. Pending acknowledgements: implementation_notices addressed to
  //      this teacher persona with acknowledgedAt is null (OBL-008/044).
  //   4. Inventory counts for the volume digest.
  const [students, allMeetings, pendingAcks] = await Promise.all([
    studentIds.length
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
    services.atlas.meetings(services.db, { limit: 200 }),
    services.notices.listForRecipient(services.db, persona.personId, {
      unacknowledgedOnly: true,
    }),
  ]);

  // Filter district meetings to the teacher's iep-version scope. Then
  // bucket: this week, scheduled-but-later.
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfToday);
  endOfWeek.setDate(endOfWeek.getDate() + 7);

  const inScopeMeetings = allMeetings.filter((m) =>
    scope.iepVersionIds.has(m.iepVersionId),
  );
  const thisWeek = inScopeMeetings
    .filter(
      (m) =>
        m.scheduledAt &&
        !m.finalizedAt &&
        m.scheduledAt >= startOfToday &&
        m.scheduledAt < endOfWeek,
    )
    .sort((a, b) => a.scheduledAt!.getTime() - b.scheduledAt!.getTime());
  const later = inScopeMeetings
    .filter(
      (m) =>
        m.scheduledAt && !m.finalizedAt && m.scheduledAt >= endOfWeek,
    )
    .sort((a, b) => a.scheduledAt!.getTime() - b.scheduledAt!.getTime());

  // --- Triage-cell derivations ------------------------------------------
  // OBL-008/044 — Implementation notices the teacher must acknowledge.
  // Source: implementation_notices.acknowledgedAt is null where
  // recipient_person_id = persona.personId. The notices service yields
  // every unacked row; we don't have a per-window "stale acknowledgement"
  // service derivation today, so every unacked notice classifies as
  // overdue from the teacher's perspective — once it's fanned out, the
  // statute calls for prompt acknowledgement.
  const ackOverdue = pendingAcks.length;

  // Meetings this week — the only deadline-flavored signal we currently
  // have that's classroom-scoped and reliably computable on the landing.
  // Surfaces as `soon` intent when nonzero; teachers don't "miss" a
  // meeting deadline themselves (the CM holds that clock), but the
  // signal lets a teacher RSVP without an extra click.
  const meetingsSoon = thisWeek.length;

  // Cells 3 + 4 are deferred: see "Out-of-scope / Coming soon" comment
  // below. Both depend on service-layer derivations that don't exist
  // yet; we render them as `pending` rather than fabricating numbers.
  //
  //   - Observations due this week: needs an observation-cadence service
  //     keyed off goal.observationFrequency × the teacher's most recent
  //     interaction. No service exposes "next observation due" today.
  //   - Service-minute fidelity: needs a per-service-line implementer
  //     edge plus a delivery-log query. The service-plans data exists
  //     (services.ieps.listServicePlans) but there's no implementer-
  //     filter or fidelity-rollup service.

  const cells: DeadlineCellInput[] = [
    {
      label: "Acknowledgements",
      oblRef: "OBL-008/044",
      overdue: ackOverdue,
      href: "/teacher/accommodations",
      sub: "Implementation notices awaiting your sign-off.",
    },
    {
      label: "Meetings this week",
      oblRef: "OBL-007",
      overdue: 0,
      soon: meetingsSoon,
      href: "/teacher",
      sub: "Scheduled plan meetings and reviews on plans you implement.",
      intentOverride: meetingsSoon > 0 ? "soon" : "ok",
    },
    {
      label: "Observations due",
      oblRef: "OBL-009",
      // Coming soon — no observation-cadence service derivation yet.
      overdue: null,
      href: "/teacher/log/behavior",
      sub: "Next behavior or goal observation per plan cadence.",
    },
    {
      label: "Service-minute fidelity",
      oblRef: "OBL-008",
      // Coming soon — no per-implementer service-line fidelity rollup
      // yet. Per-service-line implementer filtering + delivery-log
      // aggregation both need to land before this can show a number.
      overdue: null,
      href: "/teacher/accommodations",
      sub: "Service lines you implement vs. minutes delivered.",
    },
  ];

  // Inventory counts that used to be the four CountsStrip cells live on
  // the volume digest now — same numbers, lower weight in the cockpit.
  const digest: string[] = [
    `${students.length} ${students.length === 1 ? "student" : "students"} in your sections`,
    `${scope.iepVersionIds.size} ${scope.iepVersionIds.size === 1 ? "plan" : "plans"} you implement`,
    `${later.length} ${later.length === 1 ? "meeting" : "meetings"} beyond this week`,
  ];

  const orderedStudents = students
    .slice()
    .sort((a, b) =>
      a.familyName === b.familyName
        ? a.givenName.localeCompare(b.givenName)
        : a.familyName.localeCompare(b.familyName),
    );

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher"
        title={`Hi, ${firstName(persona.displayName)}.`}
        description="Today's implementation cockpit. Acknowledgements you owe, observations on the cadence, and the meetings you're invited to."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <DeadlineTriageStrip
          cells={cells}
          cols={4}
          ariaLabel="Classroom implementation clocks"
          linkComponent={Link}
        />
        <VolumeDigest items={digest} />
        <SectionRoster students={orderedStudents} />
        <UpcomingMeetings thisWeek={thisWeek} later={later} />
      </div>
    </AppShell>
  );
}

function SectionRoster({
  students,
}: {
  students: { id: string; givenName: string; familyName: string; grade: string | null }[];
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Your section"
        subtitle={`${students.length} ${students.length === 1 ? "student" : "students"} enrolled`}
      />
      {students.length === 0 ? (
        <EmptyRow label="No students enrolled in your section yet." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {students.map((s, i) => (
            <li
              key={s.id}
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <a
                href={`/teacher/students/${s.id}`}
                className="flex items-center gap-4 px-4 py-3 hover:bg-[#fafaff]"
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
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface MeetingRow {
  meetingId: string;
  iepVersionId: string;
  studentId: string;
  studentName: string;
  subtype: string;
  scheduledAt: Date | null;
  recordedAt: Date | null;
  finalizedAt: Date | null;
}

function UpcomingMeetings({
  thisWeek,
  later,
}: {
  thisWeek: MeetingRow[];
  later: MeetingRow[];
}) {
  const hasAny = thisWeek.length > 0 || later.length > 0;
  return (
    <section className="mt-9">
      <SectionHeader
        title="Upcoming meetings"
        subtitle="Plan meetings and reviews for plans you implement"
      />
      {!hasAny ? (
        <EmptyRow label="No meetings scheduled on plans you implement." />
      ) : (
        <div className="flex flex-col gap-3">
          {thisWeek.length > 0 && (
            <MeetingBlock label="This week" rows={thisWeek} accent />
          )}
          {later.length > 0 && <MeetingBlock label="Later" rows={later} />}
        </div>
      )}
    </section>
  );
}

function MeetingBlock({
  label,
  rows,
  accent,
}: {
  label: string;
  rows: MeetingRow[];
  accent?: boolean;
}) {
  return (
    <div
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{
          color: accent ? "var(--shell-accent)" : "var(--shell-muted)",
          background: accent ? "#fafaff" : "#fbfbfc",
          borderBottom: "1px solid var(--shell-hairline)",
        }}
      >
        {label}
      </div>
      <ul>
        {rows.map((m, i) => (
          <li
            key={m.meetingId}
            style={{
              borderTop:
                i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
          <a
            href={`/teacher/invitations/${m.meetingId}`}
            className="flex items-baseline gap-4 px-4 py-3 transition-colors hover:bg-[#fafaff]"
          >
            <span
              className="font-mono text-[11px] tabular-nums shrink-0"
              style={{ color: "var(--shell-muted)", width: 96 }}
            >
              {formatMeetingDate(m.scheduledAt)}
            </span>
            <div className="min-w-0 flex-1">
              <div
                className="text-sm"
                style={{ color: "var(--shell-ink)" }}
              >
                {meetingSubtypeLabel(m.subtype)} ·{" "}
                <span style={{ color: "var(--shell-muted)" }}>
                  {m.studentName}
                </span>
              </div>
            </div>
            <span
              className="text-xs"
              style={{ color: "var(--shell-accent)" }}
            >
              RSVP →
            </span>
          </a>
          </li>
        ))}
      </ul>
    </div>
  );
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
