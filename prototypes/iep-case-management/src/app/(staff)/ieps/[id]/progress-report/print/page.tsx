import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ieps, iepVersions, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { buildProgressReportDraft } from "@/db/queries/progress";
import {
  getProgressReportByIepVersion,
  listEntriesForReport,
} from "@/db/queries/progress-reports";
import { PrintHeader } from "../../../../print/PrintHeader";

const STATUS_LABEL: Record<string, string> = {
  met: "Met",
  continued: "Continued",
  modified: "Modified",
  discontinued: "Discontinued",
};

/**
 * Print-only view of a quarterly progress report. Renders the final
 * per-goal narrative + status as a static document the family receives.
 */
export default async function ProgressReportPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();

  const [meta] = await db
    .select({
      studentLegalName: students.legalName,
      preferredName: students.preferredName,
      dob: students.dob,
      gradeLevel: students.gradeLevel,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)))
    .limit(1);
  if (!meta) notFound();

  const draft = await buildProgressReportDraft({ tenantId, iepVersionId: id });
  const report = await getProgressReportByIepVersion(tenantId, id);
  const entries = report ? await listEntriesForReport(tenantId, report.id) : [];
  const entryByGoal = new Map(entries.map((e) => [e.goalId, e]));

  return (
    <article className="mx-auto w-full max-w-[8.5in] space-y-5 px-6 py-8 print:px-0 print:py-0">
      <PrintHeader
        studentLegalName={meta.studentLegalName}
        dob={meta.dob}
        gradeLevel={meta.gradeLevel}
        documentLabel="Progress report"
        documentDate={report?.deliveredAt ?? new Date()}
      />
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Progress report · {formatRange(draft.windowStart, draft.windowEnd)}
        </p>
        <h1 className="text-title font-heading text-fg-default">
          {meta.preferredName ?? meta.studentLegalName}&apos;s progress this quarter
        </h1>
      </header>

      <section className="space-y-4">
        {draft.structured.goals.map((g) => {
          const persisted = entryByGoal.get(g.goalId);
          const status = persisted ? STATUS_LABEL[persisted.status] : "—";
          return (
            <div key={g.goalId} className="break-inside-avoid space-y-1">
              <p className="text-body font-medium text-fg-default">
                {g.statement}
              </p>
              <p className="text-label text-fg-muted">
                Status: <span className="text-fg-default">{status}</span>
                {g.measurementCount > 0 ? (
                  <>
                    {" · "}
                    <span className="font-numeric text-fg-default">
                      {g.measurementCount}
                    </span>{" "}
                    measurement{g.measurementCount === 1 ? "" : "s"} this window
                  </>
                ) : null}
              </p>
              {persisted?.narrative ? (
                <p className="text-body text-fg-default whitespace-pre-line">
                  {persisted.narrative}
                </p>
              ) : (
                <p className="text-label text-fg-muted italic">
                  No narrative recorded.
                </p>
              )}
            </div>
          );
        })}
      </section>
    </article>
  );
}

function formatRange(startIso: string, endIso: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  return `${fmt(startIso)} – ${fmt(endIso)}`;
}
