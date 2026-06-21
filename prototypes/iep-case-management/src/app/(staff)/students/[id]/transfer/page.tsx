import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import { countSchoolDaysBetween } from "@/lib/deadlines/calendar";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";
import {
  prettyStatus,
  suggestedNextEvent,
  type TransferSnapshot,
} from "@/lib/students/transfer";
import { TransferWizard } from "./TransferWizard";

interface TimelineEntry {
  label: string;
  at: string;
}

export default async function TransferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");
  if (
    persona.kind === "gen_ed_teacher" ||
    persona.kind === "related_service_provider"
  ) {
    redirect("/today");
  }

  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      metadata: students.metadata,
    })
    .from(students)
    .where(and(eq(students.tenantId, tenantId), eq(students.id, id)))
    .limit(1);
  if (!student) notFound();

  const snapshot =
    ((student.metadata ?? {}) as Record<string, unknown>).transfer as
      | TransferSnapshot
      | undefined;

  const childName = student.preferredName ?? student.legalName;
  const now = await getNow();

  if (!snapshot) {
    return (
      <div className="mx-auto w-full max-w-[56rem] space-y-6 px-6 py-6">
        <header className="space-y-1">
          <p className="text-label uppercase tracking-wide text-fg-subtle">
            Inter-district transfer · for {childName}
          </p>
          <h1 className="text-hero font-heading text-fg-default">
            Start a transfer
          </h1>
          <p className="text-body text-fg-muted">
            Use this for inter-district moves under 34 CFR §300.323. The
            outgoing leg tracks the 10-school-day records-transmittal clock;
            the incoming leg tracks comparable services and the 30-day
            receiving ARD.
          </p>
        </header>

        <TransferWizard
          studentId={student.id}
          studentName={childName}
          snapshot={null}
          suggestedKind={null}
          schoolDaysUntilDeadline={null}
          calendarDaysUntilArd={null}
        />
      </div>
    );
  }

  const suggested = suggestedNextEvent(snapshot);
  const registry = defaultCalendarRegistry();

  // Countdown computation. School-day for outgoing records; calendar for
  // incoming receiving ARD.
  let schoolDaysUntilDeadline: number | null = null;
  if (
    snapshot.direction === "out" &&
    snapshot.status === "records_requested" &&
    snapshot.recordsTransmittalDeadlineAt
  ) {
    const deadline = new Date(snapshot.recordsTransmittalDeadlineAt);
    schoolDaysUntilDeadline = countSchoolDaysBetween(now, deadline, registry);
  }
  let calendarDaysUntilArd: number | null = null;
  if (
    snapshot.direction === "in" &&
    snapshot.status === "comparable_services_in_effect" &&
    snapshot.receivingArdDeadlineAt
  ) {
    const deadline = new Date(snapshot.receivingArdDeadlineAt);
    calendarDaysUntilArd = Math.ceil(
      (deadline.getTime() - now.getTime()) / 86_400_000,
    );
  }

  const timeline = buildTimeline(snapshot);

  return (
    <div className="mx-auto w-full max-w-[56rem] space-y-6 px-6 py-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          {snapshot.direction === "out"
            ? "Transfer-out"
            : "Transfer-in"}
          {snapshot.partnerLea ? ` · ${snapshot.partnerLea}` : ""} · for{" "}
          {childName}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {prettyStatus(snapshot.status)}
        </h1>
        {schoolDaysUntilDeadline != null ? (
          <p
            className={
              schoolDaysUntilDeadline < 0
                ? "text-body text-status-overdue-fg"
                : "text-body text-fg-muted"
            }
          >
            {schoolDaysUntilDeadline < 0
              ? `Records transmittal overdue by ${Math.abs(schoolDaysUntilDeadline)} school day${Math.abs(schoolDaysUntilDeadline) === 1 ? "" : "s"}`
              : `${schoolDaysUntilDeadline} school day${schoolDaysUntilDeadline === 1 ? "" : "s"} until the 10-school-day records deadline (§300.323(g))`}
          </p>
        ) : null}
        {calendarDaysUntilArd != null ? (
          <p
            className={
              calendarDaysUntilArd < 0
                ? "text-body text-status-overdue-fg"
                : "text-body text-fg-muted"
            }
          >
            {calendarDaysUntilArd < 0
              ? `Receiving ARD overdue by ${Math.abs(calendarDaysUntilArd)} calendar day${Math.abs(calendarDaysUntilArd) === 1 ? "" : "s"}`
              : `${calendarDaysUntilArd} calendar day${calendarDaysUntilArd === 1 ? "" : "s"} until the 30-day receiving ARD (§300.323(e)/(f))`}
          </p>
        ) : null}
      </header>

      <section
        aria-labelledby="timeline"
        className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4"
      >
        <h2 id="timeline" className="text-title font-heading text-fg-default">
          Timeline
        </h2>
        <ol className="space-y-1.5">
          {timeline.map((t) => (
            <li
              key={t.label}
              className="flex items-baseline gap-3 text-label text-fg-default"
            >
              <span className="font-numeric text-fg-subtle">
                {new Date(t.at).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
              <span>{t.label}</span>
            </li>
          ))}
        </ol>
        {snapshot.notes ? (
          <p className="whitespace-pre-wrap rounded-md border border-border-hairline bg-bg-surface-sunk p-2 text-label text-fg-muted">
            <span className="font-medium text-fg-default">Notes:</span>{" "}
            {snapshot.notes}
          </p>
        ) : null}
      </section>

      <TransferWizard
        studentId={student.id}
        studentName={childName}
        snapshot={snapshot}
        suggestedKind={suggested}
        schoolDaysUntilDeadline={schoolDaysUntilDeadline}
        calendarDaysUntilArd={calendarDaysUntilArd}
      />
    </div>
  );
}

function buildTimeline(s: TransferSnapshot): TimelineEntry[] {
  const out: TimelineEntry[] = [];
  out.push({
    label:
      s.direction === "out"
        ? `Transfer-out initiated${s.partnerLea ? ` — receiving LEA ${s.partnerLea}` : ""}`
        : `Transfer-in intake${s.partnerLea ? ` — sending LEA ${s.partnerLea}` : ""}`,
    at: s.initiatedAt,
  });
  if (s.recordsTransmittedAt) {
    out.push({ label: "Records marked sent", at: s.recordsTransmittedAt });
  }
  if (s.recordsReceivedAt) {
    out.push({ label: "Records received", at: s.recordsReceivedAt });
  }
  if (s.comparableServicesStartedAt) {
    out.push({
      label: "Comparable services in effect",
      at: s.comparableServicesStartedAt,
    });
  }
  if (s.receivingArdHeldAt) {
    out.push({ label: "Receiving ARD held", at: s.receivingArdHeldAt });
  }
  if (s.closedAt) {
    out.push({ label: "Transfer closed", at: s.closedAt });
  }
  return out;
}

export const dynamic = "force-dynamic";
