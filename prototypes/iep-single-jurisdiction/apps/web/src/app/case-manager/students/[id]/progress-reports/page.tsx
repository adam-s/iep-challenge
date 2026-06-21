import { ArrowLeft, FileText, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../components/shell/page-header";
import { ScopeRefusal } from "../../../../../components/shell/scope-refusal";
import { EmptyRow } from "../../../../../components/ui/empty-row";
import { getServices } from "../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../lib/persona";

// OBL-009 / 34 CFR §300.320(a)(3) — the team reports progress on each
// annual goal at least as often as report cards go home. This per-
// student surface lists every report on file, with its window + status
// + delivery timestamp + entries count. The case manager uses it to
// confirm the cycle is closing on schedule and to drill into any
// individual report for editing.

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/case-manager", label: "Caseload", icon: LayoutGrid },
    ],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function ProgressReportsPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const { id: studentId } = await params;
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
        attemptedSurface="progress reports"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const iepRows = await services.ieps.listForStudents(services.db, [studentId]);
  const version = iepRows[0]?.version;

  const reports = version
    ? await services.progressReports.listForVersion(services.db, version.id)
    : [];

  // Load per-report entry counts so the row can carry "5/5 goals
  // covered" or similar without opening the report.
  const goalCount = version
    ? (await services.ieps.listGoals(services.db, version.id)).length
    : 0;

  const entryCounts = new Map<string, number>();
  await Promise.all(
    reports.map(async (r) => {
      const entries = await services.progressReports.listEntries(
        services.db,
        r.id,
      );
      entryCounts.set(r.id, entries.length);
    }),
  );

  const finalized = reports.filter((r) => r.status === "finalized");
  const drafts = reports.filter((r) => r.status !== "finalized");

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Progress reports"
        title={`${student.givenName} ${student.familyName}`}
        description="OBL-009 · 34 CFR §300.320(a)(3) — report progress on each annual goal at least as often as report cards go home."
        actions={
          <Link
            href={`/case-manager/students/${studentId}`}
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to student
          </Link>
        }
      />
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">
        {!version ? (
          <p
            className="rounded-md border px-4 py-3 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            No plan version on file yet — the first progress-report cycle
            opens after the plan becomes effective.
          </p>
        ) : (
          <>
            <Bucket
              title="In progress"
              subtitle="Draft reports that haven't been finalized for the family yet."
              reports={drafts}
              goalCount={goalCount}
              entryCounts={entryCounts}
              studentId={studentId}
            />
            <Bucket
              title="Finalized"
              subtitle="Reports the family has on file."
              reports={finalized}
              goalCount={goalCount}
              entryCounts={entryCounts}
              studentId={studentId}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}

interface ReportRow {
  id: string;
  windowStart: Date;
  windowEnd: Date;
  status: string;
  finalizedAt: Date | null;
  deliveredAt: Date | null;
}

function Bucket({
  title,
  subtitle,
  reports,
  goalCount,
  entryCounts,
  studentId,
}: {
  title: string;
  subtitle: string;
  reports: ReportRow[];
  goalCount: number;
  entryCounts: Map<string, number>;
  studentId: string;
}) {
  return (
    <section className="mt-6 first:mt-0">
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 16, color: "var(--shell-ink)" }}
          >
            {title}
          </h2>
          <p
            className="mt-0.5 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            {subtitle}
          </p>
        </div>
        <span
          className="font-mono text-xs tabular-nums"
          style={{ color: "var(--shell-muted)" }}
        >
          {reports.length}
        </span>
      </header>
      {reports.length === 0 ? (
        <EmptyRow label="Nothing in this bucket." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {reports.map((r, i) => {
            const entries = entryCounts.get(r.id) ?? 0;
            const isFinalized = r.status === "finalized";
            return (
              <li
                key={r.id}
                className="flex items-baseline gap-4 px-4 py-3"
                style={{
                  borderTop:
                    i === 0 ? "none" : "1px solid var(--shell-hairline)",
                }}
              >
                <FileText
                  size={13}
                  strokeWidth={1.75}
                  style={{ color: "var(--shell-muted)" }}
                />
                <div className="min-w-0 flex-1">
                  <div
                    className="text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {formatWindow(r.windowStart, r.windowEnd)}
                  </div>
                  <div
                    className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {entries}/{goalCount} goals covered
                    {isFinalized && r.deliveredAt
                      ? ` · Delivered ${formatDate(r.deliveredAt)}`
                      : isFinalized && r.finalizedAt
                        ? ` · Finalized ${formatDate(r.finalizedAt)}`
                        : ""}
                  </div>
                </div>
                <StatusChip status={r.status} />
                <Link
                  href={`/case-manager/students/${studentId}/progress-reports/${r.id}`}
                  className="text-xs font-medium"
                  style={{ color: "var(--shell-accent)" }}
                >
                  {isFinalized ? "View" : "Continue"}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function StatusChip({ status }: { status: string }) {
  const palette = (() => {
    switch (status) {
      case "finalized":
        return { bg: "#eaf7f0", fg: "#1f6b3a", label: "Finalized" };
      case "delivered":
        return { bg: "#eef0fb", fg: "var(--shell-accent)", label: "Delivered" };
      default:
        return { bg: "#fbf3e0", fg: "#7a5a17", label: "Draft" };
    }
  })();
  return (
    <span
      className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: palette.bg, color: palette.fg as string }}
    >
      {palette.label}
    </span>
  );
}

// Progress windows stored as midnight-UTC; render in UTC so the
// calendar date in the database matches the date Casey sees. See
// /parent/progress for the same fix + the longer comment.
function formatWindow(start: Date, end: Date): string {
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  return `${start.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  })} – ${end.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
