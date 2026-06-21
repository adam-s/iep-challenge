import type { Goal, ProgressReport, ProgressReportEntry } from "@iep/data";
import { DisclosureCard } from "@iep/ui";
import { FamilyShell } from "../../../components/shell/family-shell";
import { EmptyRow } from "../../../components/ui/empty-row";
import { getServices } from "../../../lib/composition";
import { parentNav } from "../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Family-portal progress view. The IEP team finalizes one progress
// report per reporting window (typically every grading period) per
// 34 CFR §300.320(a)(3) / OBL-009. This surface gathers every
// finalized report on the child's active plan into a single timeline
// the family can read end-to-end — per-window narrative + per-goal
// status + per-goal narrative.

const nav = parentNav;

export default async function ParentProgressPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  if (studentIds.length === 0) {
    return (
      <FamilyShell persona={persona} nav={nav}>
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10">
          <NoChildState />
        </div>
      </FamilyShell>
    );
  }

  const [child] = await services.students.listStudentsById(
    services.db,
    studentIds,
  );
  if (!child) {
    return (
      <FamilyShell persona={persona} nav={nav}>
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10">
          <NoChildState />
        </div>
      </FamilyShell>
    );
  }

  const version =
    (await services.ieps.getLatestEffectiveVersionForStudent(
      services.db,
      child.id,
    )) ??
    (await services.ieps.listForStudents(services.db, [child.id]))[0]?.version;

  if (!version) {
    return (
      <FamilyShell persona={persona} nav={nav}>
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10">
          <Header
            childName={`${child.givenName} ${child.familyName}`}
            subtitle="The team is still building the plan; the first progress report comes after the plan starts."
          />
        </div>
      </FamilyShell>
    );
  }

  const [reports, goals] = await Promise.all([
    services.progressReports.listForVersion(services.db, version.id),
    services.ieps.listGoals(services.db, version.id),
  ]);

  const finalized = reports
    .filter((r) => r.status === "finalized")
    .sort(
      (a, b) => b.windowStart.getTime() - a.windowStart.getTime(),
    );

  const entriesByReport = new Map<string, ProgressReportEntry[]>();
  await Promise.all(
    finalized.map(async (r) => {
      const entries = await services.progressReports.listEntries(
        services.db,
        r.id,
      );
      entriesByReport.set(r.id, entries);
    }),
  );

  const goalsById = new Map(goals.map((g) => [g.id, g]));

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <Header
          childName={`${child.givenName} ${child.familyName}`}
          subtitle={
            finalized.length === 0
              ? `No finalized progress reports yet. ${child.givenName}'s team will send one at the end of each reporting window.`
              : `${finalized.length} progress report${finalized.length === 1 ? "" : "s"} on file. Newest first.`
          }
        />
        <div className="mt-5">
          <DisclosureCard
            audience="family"
            headline="How often you'll hear about progress"
            summary={
              <>
                The team writes a progress update on every goal at least
                as often as you get report cards for any of your other
                students. If a window passes without one, ask the team.
              </>
            }
            citation={{
              ref: "34 CFR §300.320(a)(3) · OBL-009",
              text: "A description of— (i) How the child's progress toward meeting the annual goals described in paragraph (a)(2) of this section will be measured; and (ii) When periodic reports on the progress the child is making toward meeting the annual goals (such as through the use of quarterly or other periodic reports, concurrent with the issuance of report cards) will be provided.",
            }}
          />
        </div>
        {finalized.length === 0 ? (
          <EmptyRow label="When the team finalizes a progress report it lands here." />
        ) : (
          <ol className="mt-5 space-y-6">
            {finalized.map((r) => (
              <li key={r.id}>
                <ReportCard
                  report={r}
                  entries={entriesByReport.get(r.id) ?? []}
                  goalsById={goalsById}
                />
              </li>
            ))}
          </ol>
        )}
      </div>
    </FamilyShell>
  );
}

function Header({
  childName,
  subtitle,
}: {
  childName: string;
  subtitle: string;
}) {
  return (
    <header className="mb-5">
      <div
        className="text-[10px] font-medium uppercase tracking-[0.16em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Family portal · How it's going
      </div>
      <h1
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 28 }}
      >
        {childName}
      </h1>
      <p
        className="mt-2 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {subtitle}
      </p>
    </header>
  );
}

function ReportCard({
  report,
  entries,
  goalsById,
}: {
  report: ProgressReport;
  entries: ProgressReportEntry[];
  goalsById: Map<string, Goal>;
}) {
  return (
    <article
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-baseline justify-between gap-3">
        <div>
          <div
            className="text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {formatWindow(report.windowStart, report.windowEnd)}
          </div>
          {report.deliveredAt ? (
            <div
              className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Sent home {formatDate(report.deliveredAt)}
            </div>
          ) : (
            <div
              className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Finalized {report.finalizedAt ? formatDate(report.finalizedAt) : ""}
            </div>
          )}
        </div>
      </header>

      {report.narrative ? (
        <p
          className="mt-3 text-sm leading-relaxed"
          style={{ color: "var(--shell-ink)" }}
        >
          {report.narrative}
        </p>
      ) : null}

      {entries.length === 0 ? (
        <p
          className="mt-3 text-xs italic"
          style={{ color: "var(--shell-muted)" }}
        >
          No per-goal entries on this report.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {entries.map((e) => (
            <li key={e.id}>
              <GoalEntry entry={e} goal={goalsById.get(e.goalId) ?? null} />
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function GoalEntry({
  entry,
  goal,
}: {
  entry: ProgressReportEntry;
  goal: Goal | null;
}) {
  return (
    <div
      className="rounded-md border p-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div
            className="text-[10px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {goal?.domain ?? "Goal"}
          </div>
          <div
            className="mt-0.5 text-sm leading-relaxed"
            style={{ color: "var(--shell-ink)" }}
          >
            {goal?.statement ?? "(goal no longer on file)"}
          </div>
        </div>
        <StatusChip status={entry.status} />
      </div>
      {entry.narrative ? (
        <p
          className="mt-2 text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {entry.narrative}
        </p>
      ) : null}
    </div>
  );
}

function StatusChip({
  status,
}: {
  status: ProgressReportEntry["status"];
}) {
  const palette = (() => {
    switch (status) {
      case "met":
        return { bg: "#eaf7f0", fg: "#1f6b3a", label: "Goal met" };
      case "continued":
        return { bg: "#eef0fb", fg: "var(--shell-accent)", label: "Continuing" };
      case "modified":
        return { bg: "#fbf3e0", fg: "#7a5a17", label: "Adjusted" };
      case "discontinued":
        return { bg: "#fbe7e7", fg: "#a13434", label: "Discontinued" };
    }
  })();
  return (
    <span
      className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: palette.bg, color: palette.fg as string }}
    >
      {palette.label}
    </span>
  );
}

function NoChildState() {
  return (
    <div
      className="rounded-lg border bg-white p-8 text-sm"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      We don't have any students on file for this account yet. Contact
      your child's school to be added as a legal party on their record.
    </div>
  );
}

// Progress-report window_start/window_end are timestamp-with-tz columns
// holding a midnight-UTC marker for a calendar date (e.g. "Feb 15
// 00:00:00 UTC"). Rendering with the default toLocaleDateString
// converts UTC → local browser tz; for any tz west of UTC that shifts
// Feb 15 back to Feb 14 and parents/staff see the wrong date. Force
// UTC so the rendered date is the calendar date the team actually saved.
function formatWindow(start: Date, end: Date): string {
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const startStr = start.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
  const endStr = end.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${startStr} – ${endStr}`;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
