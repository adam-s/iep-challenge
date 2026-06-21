import { notFound } from "next/navigation";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDb } from "@/db/client";
import { domainEvents } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { buildProgressReportDraft } from "@/db/queries/progress";
import { getActingPersona } from "@/lib/rights/persona";
import {
  replayProgressReport,
  type AuditReplayEvent,
  type ProgressReportState,
} from "@/lib/machines/progress-report";
import { ProgressReportPanel } from "@/components/progress-report/ProgressReportPanel";

const STATE_LABEL: Record<ProgressReportState, string> = {
  absent: "No draft yet",
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
};

const STATE_TONE: Record<ProgressReportState, string> = {
  absent: "border-zinc-300 bg-zinc-50 text-zinc-700",
  draft: "border-amber-300 bg-amber-50 text-amber-900",
  in_review: "border-sky-300 bg-sky-50 text-sky-900",
  approved: "border-emerald-300 bg-emerald-50 text-emerald-900",
};

export default async function ProgressReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: iepVersionId } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();

  // Build the latest draft preview (deterministic; cheap).
  let draftPreview;
  try {
    draftPreview = await buildProgressReportDraft({ tenantId, iepVersionId });
  } catch {
    notFound();
  }

  // Replay audit events for state.
  const eventRows = await db
    .select()
    .from(domainEvents)
    .where(
      and(
        eq(domainEvents.tenantId, tenantId),
        eq(domainEvents.aggregateKind, "iep_version"),
        eq(domainEvents.aggregateId, iepVersionId),
      ),
    )
    .orderBy(asc(domainEvents.occurredAt));
  const events: AuditReplayEvent[] = eventRows
    .filter((r) => r.eventType.startsWith("progress_report."))
    .map((r) => ({
      action: r.eventType,
      actorPersonId: ((r.payload as Record<string, unknown>)?.actorPersonId as string) ?? "",
      at: r.occurredAt.toISOString(),
      metadata: r.payload as Record<string, unknown>,
    }));

  const replay = replayProgressReport({ iepVersionId, events });

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Progress report — quarterly
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          {draftPreview.studentName}
        </h2>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="outline" className={STATE_TONE[replay.state]}>
            {STATE_LABEL[replay.state]}
          </Badge>
          <span>
            Window: {new Date(draftPreview.windowStart).toLocaleDateString()} —{" "}
            {new Date(draftPreview.windowEnd).toLocaleDateString()}
          </span>
          <Link
            href={`/ieps/${iepVersionId}`}
            className="underline-offset-2 hover:underline"
          >
            ← Back to IEP version
          </Link>
        </div>
      </div>

      <ProgressReportPanel
        iepVersionId={iepVersionId}
        actingPersonaKind={persona.kind}
        state={replay.state}
        draftEventId={replay.context.draftEventId ?? null}
        draftText={draftPreview.text}
        events={events}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Structured signal (drives the draft)
          </CardTitle>
          <CardDescription>
            Goal measurements + service sessions in the reporting window. The
            draft above is rendered deterministically from this data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Goals
            </p>
            <ul className="space-y-1">
              {draftPreview.structured.goals.map((g) => (
                <li key={g.goalId} className="rounded border bg-card p-2">
                  <p className="font-medium">{g.statement}</p>
                  <p className="text-muted-foreground">
                    {g.measurementCount} measurement
                    {g.measurementCount === 1 ? "" : "s"} ·
                    {g.latestRubric
                      ? ` latest: ${g.latestRubric}`
                      : " no recent capture"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Services
            </p>
            <ul className="space-y-1">
              {draftPreview.structured.services.map((s) => (
                <li
                  key={s.serviceId}
                  className="rounded border bg-card p-2"
                >
                  <span className="font-medium">
                    {s.serviceType.replace(/_/g, " ")}
                  </span>{" "}
                  · {s.delivered} delivered
                  {s.planned != null ? ` / ${s.planned} planned` : ""}
                  {s.missed > 0 ? ` · ${s.missed} missed` : ""}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

export const dynamic = "force-dynamic";
