import { currentContext, type ARDState } from "@iep/domain/machines";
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
import { caseManagerNav } from "../../lib/case-manager-nav";
import { getServices } from "../../lib/composition";
import { formatRelative } from "../../lib/messaging-helpers";
import { getCurrentPersona, requirePersonaKind } from "../../lib/persona";

const nav = caseManagerNav;
const MS_PER_DAY = 86_400_000;
const SOON_WINDOW_DAYS = 7;
// Per CLAUDE.md "patterns learned the hard way": OBL-014 calls a PWN
// draft stale after the per-trigger draft window (typically 5 days for
// most triggers). We use 5 calendar days as the rolled-up signal —
// per-trigger refinement happens on the PWN detail surface.
const PWN_DRAFT_WINDOW_DAYS = 5;

export default async function CaseManagerLanding() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const [
    students,
    iepRows,
    recentAudit,
    allPwns,
    consents,
    openRecordsRequests,
    annualReviewRows,
  ] = await Promise.all([
    studentIds.length
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.ieps.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
    services.audit.list(services.db, {
      limit: 50,
      since: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    }),
    services.pwns.list(services.db, { limit: 200 }),
    studentIds.length
      ? services.consents.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.recordsRequests.listOpenForStudents(services.db, studentIds)
      : Promise.resolve([]),
    // Caseload-scoped annual-review pile (OBL-004). The case manager
    // sees only IEPs rooted in their `IS_CASE_MANAGER_FOR` edges.
    studentIds.length
      ? services.ieps.listWithAnnualReviewDue(services.db, {
          studentIds,
        })
      : Promise.resolve([]),
  ]);

  // Per-IEP ARD state, with recess metadata pulled out of context so the
  // recess-pending cell can compute overdue-vs-soon without re-deriving
  // upstream of the machine.
  const studentIdSet = new Set(studentIds);
  const myPwns = allPwns.filter((p) => studentIdSet.has(p.studentId));
  const iepByStudent = new Map<string, { ardState: ARDState }>();
  const versionIds: string[] = [];
  // Recess timestamps keyed by iepVersionId so we can render a per-row
  // recess-ends date on the caseload list later if needed.
  const recessEndsByVersion = new Map<string, Date>();
  let inPrepCount = 0;
  for (const row of iepRows) {
    versionIds.push(row.version.id);
    const ardState = services.ard.machine.getState(
      row.version.currentSnapshot,
    ) as ARDState;
    iepByStudent.set(row.iep.studentId, { ardState });
    if (ardState === "proposed" || ardState === "notice_pending") {
      inPrepCount += 1;
    }
    if (ardState === "recess_pending") {
      // currentContext reads recessEndsAt off the persisted snapshot.
      // The xstate restore returns a fresh actor; cheap at the row count
      // a single CM's caseload will ever produce.
      const ctx = currentContext(
        // The data layer types the snapshot as `unknown` jsonb; the
        // domain currentContext expects the xstate persisted shape.
        // Cast is local and safe — if the cast is wrong the call
        // throws, which we want to surface during dev.
        row.version.currentSnapshot as never,
      );
      if (ctx.recessEndsAt) {
        recessEndsByVersion.set(row.version.id, new Date(ctx.recessEndsAt));
      }
    }
  }

  // Goal flags — caseload-wide list of every goal a teacher or
  // specialist has flagged for revision at the next ARD. (OBL-024.)
  const flaggedGoals = versionIds.length
    ? await services.ieps.listFlaggedGoalsForVersions(services.db, versionIds)
    : [];

  const todayIso = new Date().toISOString().slice(0, 10);
  const today = new Date(`${todayIso}T00:00:00Z`);

  // --- Deadline derivations ----------------------------------------------
  // OBL-019 — 10-school-day ARD recess. Buckets each recess_pending IEP
  // version by its `recessEndsAt`. We approximate "school days" with
  // calendar days at the count level — the actual finalize-by date is
  // enforced by the @iep/domain machine; this strip just surfaces the
  // urgency. Overdue = recessEndsAt < today; soon = within SOON_WINDOW_DAYS.
  let recessOverdue = 0;
  let recessSoon = 0;
  for (const [, endsAt] of recessEndsByVersion.entries()) {
    const d = daysBetween(endsAt, today);
    if (d < 0) recessOverdue += 1;
    else if (d <= SOON_WINDOW_DAYS) recessSoon += 1;
  }

  // OBL-014 — PWN draft → delivered. Draft PWNs older than the 5-day
  // window. Scoped to caseload via the studentIdSet filter applied to
  // services.pwns.list (myPwns).
  let pwnDraftOverdue = 0;
  let pwnDraftSoon = 0;
  for (const p of myPwns) {
    if (p.status !== "drafted") continue;
    const ageDays = daysBetween(today, new Date(p.createdAt)) * -1;
    // ageDays = today - createdAt (in days, positive). overdue once
    // past the window; soon as the window closes (within 1 day of cap).
    if (ageDays > PWN_DRAFT_WINDOW_DAYS) pwnDraftOverdue += 1;
    else if (ageDays >= PWN_DRAFT_WINDOW_DAYS - 1) pwnDraftSoon += 1;
  }

  // OBL-047 — Records-request 45-day, scoped to caseload. Same
  // bucketing as admin's `Records 45-day` cell. The CM is the relay
  // (parent on caseload has a pending request); the admin owns the
  // overall queue.
  let recordsOverdue = 0;
  let recordsSoon = 0;
  for (const r of openRecordsRequests) {
    if (!r.responseDueAt) continue;
    const d = daysBetween(asDate(r.responseDueAt), today);
    if (d < 0) recordsOverdue += 1;
    else if (d <= SOON_WINDOW_DAYS) recordsSoon += 1;
  }

  // OBL-024 — goal-flag pile. Every flagged goal is one "open
  // revisit-at-next-ARD" signal; the CM triages them before the next
  // meeting agenda gets built. Classify as overdue (warn) when nonzero
  // because each flag is an explicit blocker on the next ARD agenda.
  const flaggedGoalsCount = flaggedGoals.length;

  // OBL-004 — Annual ARD 365-day review. Each IEP carries an
  // `annualReviewDueAt` set on finalize. Caseload-scoped via the
  // query's `studentIds` filter. Pre-lift rows have null and are
  // intentionally excluded — the cell shows only IEPs with a real
  // due date, so newly-finalized plans surface immediately and older
  // rows wait for their next finalize cycle to populate the column.
  let annualArdOverdue = 0;
  let annualArdSoon = 0;
  for (const row of annualReviewRows) {
    const d = daysBetween(row.annualReviewDueAt, today);
    if (d < 0) annualArdOverdue += 1;
    else if (d <= SOON_WINDOW_DAYS) annualArdSoon += 1;
  }

  // --- CountsStrip-style inventory (volume digest) -----------------------
  // The prior CountsStrip surfaced four inventory counts as primary
  // signal. They live in the volume digest now — same numbers, lower
  // weight in the cockpit.
  const counts = {
    activeIeps: iepRows.length,
    inPrepArds: inPrepCount,
    openConsents: consents.filter((c) => c.status === "requested").length,
    draftPwns: myPwns.filter((p) => p.status === "drafted").length,
  };

  // Cell layout — 6 cells. Ordered so the most time-sensitive (every
  // clock with a hard statutory window the CM can blow) come first.
  const cells: DeadlineCellInput[] = [
    {
      label: "Annual review",
      oblRef: "OBL-004",
      overdue: annualArdOverdue,
      soon: annualArdSoon,
      href: "/case-manager/meetings",
      sub: "365-day annual-review cycle.",
    },
    {
      label: "Meeting recess 10-day",
      oblRef: "OBL-019",
      overdue: recessOverdue,
      soon: recessSoon,
      href: "/case-manager/meetings",
      sub: "Reconvene-by date for paused meetings.",
    },
    {
      label: "Notice delivery",
      oblRef: "OBL-014",
      overdue: pwnDraftOverdue,
      soon: pwnDraftSoon,
      href: "/case-manager/meetings",
      sub: "Drafted prior-written notices past the delivery window.",
    },
    {
      label: "Goal flags",
      oblRef: "OBL-024",
      // Treat any flagged goal as triage-worthy; the underlying queue
      // page sorts by flag-date.
      overdue: flaggedGoalsCount,
      href: "/case-manager/flagged-goals",
      sub: "Goals to revisit at the next meeting.",
    },
    {
      label: "Records relays",
      oblRef: "OBL-047",
      overdue: recordsOverdue,
      soon: recordsSoon,
      // No CM-specific records queue yet; route to the student detail
      // (records requests show up there in context) by way of the
      // caseload page. When a dedicated route lifts, update this href.
      href: "/case-manager",
      sub: "Open records requests on your caseload.",
    },
    {
      label: "Progress reports",
      oblRef: "OBL-009",
      // No service yet surfaces "progress reports due for the current
      // reporting window." Classifying as pending keeps the cell honest
      // — counts come from the report-card cadence service when it
      // lifts.
      overdue: null,
      href: "/case-manager",
      sub: "Per-window narrative progress.",
    },
  ];

  const digest: string[] = [
    `${students.length} students`,
    `${counts.activeIeps} active plans`,
    `${counts.inPrepArds} meetings in prep`,
    `${counts.openConsents} open consents`,
    `${counts.draftPwns} draft notices`,
  ];

  // Order caseload: students with active ARD prep first, then by family name.
  const orderedStudents = students.slice().sort((a, b) => {
    const aState = iepByStudent.get(a.id)?.ardState;
    const bState = iepByStudent.get(b.id)?.ardState;
    const aUrgent = aState && (aState === "proposed" || aState === "notice_pending");
    const bUrgent = bState && (bState === "proposed" || bState === "notice_pending");
    if (aUrgent && !bUrgent) return -1;
    if (!aUrgent && bUrgent) return 1;
    return a.familyName.localeCompare(b.familyName);
  });

  // Filter recent activity to in-scope resources only.
  const inScope = new Set<string>([
    ...studentIds,
    ...scope.iepVersionIds,
  ]);
  const activity = recentAudit
    .filter((a) => inScope.has(a.resourceId))
    .slice(0, 8);

  // Actor display names for the activity feed. One query, in-memory join.
  const actorIds = Array.from(
    new Set(activity.map((a) => a.actorPersonId).filter((id): id is string => Boolean(id))),
  );
  const actors = actorIds.length
    ? await services.directory.listUsersById(services.db, actorIds)
    : [];
  const actorById = new Map(
    actors.map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
  );

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager"
        title={`Hi, ${firstName(persona.displayName)}.`}
        description="Your caseload triage cockpit. Each cell is a statutory clock you own per student; the click-through goes to that clock's filtered queue."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <DeadlineTriageStrip
          cells={cells}
          cols={3}
          ariaLabel="Caseload statutory clocks"
          linkComponent={Link}
        />
        <VolumeDigest items={digest} />
        <Caseload students={orderedStudents} iepByStudent={iepByStudent} />
        <RecentActivity activity={activity} actorById={actorById} />
      </div>
    </AppShell>
  );
}

function Caseload({
  students,
  iepByStudent,
}: {
  students: { id: string; givenName: string; familyName: string; grade: string | null }[];
  iepByStudent: Map<string, { ardState: ARDState }>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Caseload"
        subtitle={`${students.length} ${students.length === 1 ? "student" : "students"} you case-manage`}
      />
      {students.length === 0 ? (
        <EmptyRow label="No students in scope yet." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {students.map((s, i) => {
            const entry = iepByStudent.get(s.id);
            return (
              <li
                key={s.id}
                style={{
                  borderTop:
                    i === 0 ? "none" : "1px solid var(--shell-hairline)",
                }}
              >
                <Link
                  href={`/case-manager/students/${s.id}`}
                  className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-[#fafaff]"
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
                  <div className="hidden md:block">
                    {entry ? (
                      <ArdStateBadge state={entry.ardState} />
                    ) : (
                      <span
                        className="text-xs"
                        style={{ color: "var(--shell-muted)" }}
                      >
                        No plan
                      </span>
                    )}
                  </div>
                  <span
                    className="text-xs"
                    style={{ color: "var(--shell-accent)" }}
                  >
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function RecentActivity({
  activity,
  actorById,
}: {
  activity: {
    id: string;
    occurredAt: Date;
    action: string;
    actorPersonId: string | null;
  }[];
  actorById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Recent activity"
        subtitle="The last month, on your caseload"
      />
      {activity.length === 0 ? (
        <EmptyRow label="No audit entries in the last 30 days." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {activity.map((a, i) => (
            <li
              key={a.id}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                className="font-mono text-[11px] tabular-nums"
                style={{ color: "var(--shell-muted)", width: 96 }}
              >
                {formatRelative(a.occurredAt, {
                  includeYesterday: false,
                  dayThreshold: 30,
                })}
              </span>
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {prettyAction(a.action)}
                </div>
                {a.actorPersonId ? (
                  <div
                    className="mt-0.5 text-xs"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {actorById.get(a.actorPersonId) ?? "Unknown actor"}
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ArdStateBadge({ state }: { state: ARDState }) {
  const { label, bg, color } = ardStatePresentation(state);
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: bg, color }}
    >
      {label}
    </span>
  );
}

function ardStatePresentation(state: ARDState): {
  label: string;
  bg: string;
  color: string;
} {
  if (state.startsWith("finalized")) {
    return { label: "Finalized", bg: "#eaf7f0", color: "#1f6b3a" };
  }
  switch (state) {
    case "proposed":
      return { label: "Proposed", bg: "#fbf3e0", color: "#7a5a17" };
    case "notice_pending":
      return { label: "Notice pending", bg: "#fbf3e0", color: "#7a5a17" };
    case "in_meeting":
      return { label: "In meeting", bg: "#eef0fb", color: "var(--shell-accent)" };
    case "reconciled":
      return { label: "Reconciled", bg: "#eef0fb", color: "var(--shell-accent)" };
    case "recess_pending":
      return { label: "Recessed", bg: "#f0f0f3", color: "var(--shell-muted)" };
    case "adjourned_recording":
      return { label: "Recording", bg: "#f0f0f3", color: "var(--shell-muted)" };
    case "forced_implementation":
      return { label: "Forced", bg: "#fbe7e7", color: "#a13434" };
    default:
      return { label: state, bg: "#f0f0f3", color: "var(--shell-muted)" };
  }
}

function prettyAction(action: string): string {
  // "ard.notice_sent" → "Meeting: notice sent"; "pwn.drafted" → "Notice: drafted";
  // "goal.updated" → "Goal: updated"; "session.persona_set" → "Session: persona set".
  const [namespace, ...rest] = action.split(".");
  const verb = rest.join(".").replaceAll("_", " ");
  const namespaceLabels: Record<string, string> = {
    ard: "Meeting",
    pwn: "Notice",
  };
  const prefix =
    namespaceLabels[namespace.toLowerCase()] ??
    (namespace.toUpperCase() === namespace
      ? namespace.toUpperCase()
      : namespace[0]?.toUpperCase() + namespace.slice(1));
  return `${prefix}: ${verb}`;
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
