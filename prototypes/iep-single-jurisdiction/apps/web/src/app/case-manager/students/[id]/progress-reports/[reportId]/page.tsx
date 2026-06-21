import type { Goal, ProgressReportEntry } from "@iep/data";
import { ArrowLeft, FileText, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../../components/shell/page-header";
import { ScopeRefusal } from "../../../../../../components/shell/scope-refusal";
import { getServices } from "../../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../../lib/persona";
import { EntryForm } from "./entry-form";
import { FinalizePanel } from "./finalize-panel";
import { NarrativeForm } from "./narrative-form";

// OBL-009 — per-report editor. The case manager writes one entry per
// goal (status + narrative), updates the report-level narrative, then
// finalizes (optionally marking delivered to the family). All three
// actions reuse the existing performMutation pipeline; this surface
// is just the assembly.

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/case-manager", label: "Caseload", icon: LayoutGrid },
    ],
  },
];

interface RouteParams {
  params: Promise<{ id: string; reportId: string }>;
}

export default async function ProgressReportEditorPage({
  params,
}: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const { id: studentId, reportId } = await params;
  const services = await getServices();

  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(studentId)) {
    return (
      <ScopeRefusal
        persona={persona}
        services={services}
        studentId={studentId}
        nav={nav}
        attemptedSurface="progress report editor"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const report = await services.progressReports.getById(services.db, reportId);
  if (!report) notFound();

  const [goals, entries] = await Promise.all([
    services.ieps.listGoals(services.db, report.iepVersionId),
    services.progressReports.listEntries(services.db, reportId),
  ]);
  const entriesByGoal = new Map(entries.map((e) => [e.goalId, e]));

  const covered = entries.length;
  const total = goals.length;
  const isFinalized = report.status === "finalized";

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Progress report"
        title={`${student.givenName} ${student.familyName}`}
        description={`${formatWindow(report.windowStart, report.windowEnd)} · ${covered}/${total} goals covered · ${isFinalized ? "finalized" : "draft"}`}
        actions={
          <Link
            href={`/case-manager/students/${studentId}/progress-reports`}
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to reports
          </Link>
        }
      />
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">
        <p
          className="rounded-md border px-3 py-2 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "var(--shell-canvas)",
            color: "var(--shell-muted)",
          }}
        >
          34 CFR §300.320(a)(3) — the team must report progress on each
          annual goal at least as often as report cards go home. Write
          one entry per goal below, then capture the report-level
          narrative and finalize.
        </p>

        <section className="mt-6">
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 16, color: "var(--shell-ink)" }}
          >
            Per-goal entries
          </h2>
          <ul className="mt-3 space-y-4">
            {goals.map((g) => (
              <li key={g.id}>
                <GoalEntryCard
                  studentId={studentId}
                  iepVersionId={report.iepVersionId}
                  reportId={reportId}
                  goal={g}
                  entry={entriesByGoal.get(g.id)}
                  disabled={isFinalized}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8">
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 16, color: "var(--shell-ink)" }}
          >
            Report-level narrative
          </h2>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            One paragraph the family reads first — a plain-language
            summary of how the window went.
          </p>
          <NarrativeForm
            studentId={studentId}
            iepVersionId={report.iepVersionId}
            reportId={reportId}
            initialNarrative={report.narrative ?? ""}
            disabled={isFinalized}
          />
        </section>

        <FinalizePanel
          studentId={studentId}
          iepVersionId={report.iepVersionId}
          reportId={reportId}
          covered={covered}
          total={total}
          isFinalized={isFinalized}
        />
      </div>
    </AppShell>
  );
}

function GoalEntryCard({
  studentId,
  iepVersionId,
  reportId,
  goal,
  entry,
  disabled,
}: {
  studentId: string;
  iepVersionId: string;
  reportId: string;
  goal: Goal;
  entry: ProgressReportEntry | undefined;
  disabled: boolean;
}) {
  return (
    <article
      className="rounded-lg border bg-white p-4"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-baseline gap-3">
        <FileText
          size={13}
          strokeWidth={1.75}
          style={{ color: "var(--shell-muted)" }}
        />
        <div className="min-w-0 flex-1">
          <div
            className="text-[10px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {goal.domain}
          </div>
          <div
            className="mt-0.5 text-sm leading-relaxed"
            style={{ color: "var(--shell-ink)" }}
          >
            {goal.statement}
          </div>
        </div>
      </header>
      <EntryForm
        studentId={studentId}
        iepVersionId={iepVersionId}
        reportId={reportId}
        goalId={goal.id}
        initialStatus={entry?.status ?? null}
        initialNarrative={entry?.narrative ?? ""}
        disabled={disabled}
      />
    </article>
  );
}

function formatWindow(start: Date, end: Date): string {
  return `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
}
