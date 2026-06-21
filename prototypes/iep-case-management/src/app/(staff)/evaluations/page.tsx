import Link from "next/link";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  ActionRow,
  type ActionRowTone,
  PageHeader,
  PageShell,
} from "@/components/primitives";
import { evaluations, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import { cn } from "@/lib/utils";
import { countSchoolDaysBetween } from "@/lib/deadlines/calendar";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";
import { listTriennialTriggers } from "@/db/queries/triennial-triggers";

const STATE_ORDER = [
  "consent_pending",
  "in_progress",
  "report_drafted",
  "report_finalized",
  "eligibility_determined",
] as const;
type EvalState = (typeof STATE_ORDER)[number];

const STATE_LABEL: Record<EvalState, string> = {
  consent_pending: "Consent pending",
  in_progress: "Assessing",
  report_drafted: "Report drafted",
  report_finalized: "Report finalized",
  eligibility_determined: "Eligibility set",
};

export default async function EvaluationsPage() {
  const persona = await getActingPersona();
  const tenantId = await getActiveTenantId();
  const today = await getNow();
  const db = getDb();

  const rows = await db
    .select({
      id: evaluations.id,
      state: evaluations.state,
      evaluationType: evaluations.evaluationType,
      consentReceivedAt: evaluations.consentReceivedAt,
      reportDueAt: evaluations.reportDueAt,
      studentId: students.id,
      studentName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
    })
    .from(evaluations)
    .innerJoin(students, eq(students.id, evaluations.studentId))
    .where(eq(evaluations.tenantId, tenantId));

  // Bucket by state.
  const buckets = new Map<EvalState, typeof rows>();
  for (const s of STATE_ORDER) buckets.set(s, []);
  for (const r of rows) {
    const arr = buckets.get(r.state) ?? [];
    arr.push(r);
    buckets.set(r.state, arr);
  }

  const overdue = rows
    .filter(
      (r) =>
        r.state !== "report_finalized" &&
        r.state !== "eligibility_determined" &&
        r.reportDueAt &&
        new Date(r.reportDueAt) < today,
    )
    .sort(
      (a, b) =>
        new Date(a.reportDueAt!).getTime() -
        new Date(b.reportDueAt!).getTime(),
    );

  const calendarRegistry = defaultCalendarRegistry();
  const triennial = await listTriennialTriggers(tenantId, persona, today);

  return (
    <PageShell density="compact">
      <PageHeader
        eyebrow={`${persona.displayName} · Evaluations pipeline`}
        title={
          overdue.length === 0
            ? `${rows.length} evaluation${rows.length === 1 ? "" : "s"} in flight.`
            : overdue.length === 1
              ? "1 evaluation past the 45-day window."
              : `${overdue.length} evaluations past the 45-day window.`
        }
        description="IDEA gives the LEA 45 school days from consent to a complete evaluation. Countdown uses the district instructional calendar — weekends, holidays, and summer don’t count against the clock."
      />

      {triennial.overdue.length > 0 || triennial.approaching.length > 0 ? (
        <section
          aria-label="Triennial reevaluations"
          className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4"
        >
          <h2 className="text-label uppercase tracking-wide text-fg-subtle">
            Triennial reevaluations · OBL-005
          </h2>
          <p className="text-label text-fg-muted">
            Three-year reevaluation mark approaching or passed. Initial
            consent + REED kicks off the next cycle.
          </p>
          <ul className="divide-y divide-border-hairline">
            {[...triennial.overdue, ...triennial.approaching].map((r) => {
              const label =
                r.daysUntilDue < 0
                  ? `${Math.abs(r.daysUntilDue)}d past 3-year mark`
                  : `${r.daysUntilDue}d to 3-year mark`;
              const tone =
                r.daysUntilDue < 0
                  ? "text-status-overdue-fg"
                  : "text-status-warning-fg";
              return (
                <li
                  key={r.studentId}
                  className="flex items-baseline gap-3 py-2"
                >
                  <Link
                    href={`/students/${r.studentId}`}
                    className="text-body font-medium text-fg-default hover:underline"
                  >
                    {r.preferredName ?? r.studentName}
                  </Link>
                  <span className="text-label text-fg-muted">
                    Last eligibility{" "}
                    {r.lastEligibilityAt.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                  <span
                    className={cn("ml-auto font-numeric text-label", tone)}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="grid auto-rows-min gap-3 lg:grid-cols-5">
        {STATE_ORDER.map((state) => {
          const bucket = buckets.get(state) ?? [];
          return (
            <section
              key={state}
              aria-label={STATE_LABEL[state]}
              className="flex min-h-[12rem] flex-col rounded-lg border border-border-hairline bg-bg-surface-muted"
            >
              <header className="flex items-baseline justify-between border-b border-border-hairline px-3 py-2">
                <h2 className="text-label uppercase tracking-wide text-fg-subtle">
                  {STATE_LABEL[state]}
                </h2>
                <span className="font-numeric text-label text-fg-muted">
                  {bucket.length}
                </span>
              </header>
              <ol className="flex-1 space-y-2 p-2">
                {bucket.length === 0 ? (
                  <li className="rounded-md border border-dashed border-border-hairline p-3 text-label text-fg-subtle">
                    None.
                  </li>
                ) : (
                  bucket.map((r) => (
                    <li key={r.id}>
                      <ActionRow
                        tone={evalRowTone({
                          dueAt: r.reportDueAt,
                          today,
                          registry: calendarRegistry,
                          terminal:
                            state === "report_finalized" ||
                            state === "eligibility_determined",
                        })}
                        statusLabel={compactCountdownLabel({
                          dueAt: r.reportDueAt,
                          today,
                          registry: calendarRegistry,
                          terminal:
                            state === "report_finalized" ||
                            state === "eligibility_determined",
                        })}
                        subject={r.preferredName ?? r.studentName}
                        context={[
                          prettyEvalType(r.evaluationType),
                          r.gradeLevel ? `Grade ${r.gradeLevel}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        timeState={STATE_LABEL[state]}
                        href={`/evaluations/${r.id}`}
                        actionLabel="Open"
                        layout="stacked"
                        className="rounded-md"
                      />
                    </li>
                  ))
                )}
              </ol>
            </section>
          );
        })}
      </div>
    </PageShell>
  );
}

function countdownLabel({
  dueAt,
  today,
  registry,
  terminal,
}: {
  dueAt: string | null;
  today: Date;
  registry: ReturnType<typeof defaultCalendarRegistry>;
  terminal: boolean;
}): string {
  if (!dueAt) {
    return "No deadline yet";
  }
  if (terminal) {
    return "Complete";
  }
  const due = new Date(dueAt);
  const isPast = due < today;
  const schoolDays = isPast
    ? countSchoolDaysBetween(due, today, registry)
    : countSchoolDaysBetween(today, due, registry);

  if (isPast) {
    return `${schoolDays} school day${schoolDays === 1 ? "" : "s"} past due`;
  }
  if (schoolDays <= 5) {
    return `Due in ${schoolDays} school day${schoolDays === 1 ? "" : "s"}`;
  }
  return `Due in ${schoolDays} school days`;
}

function compactCountdownLabel(args: {
  dueAt: string | null;
  today: Date;
  registry: ReturnType<typeof defaultCalendarRegistry>;
  terminal: boolean;
}): string {
  if (!args.dueAt) return "No deadline";
  if (args.terminal) return "Complete";

  const due = new Date(args.dueAt);
  const isPast = due < args.today;
  const schoolDays = isPast
    ? countSchoolDaysBetween(due, args.today, args.registry)
    : countSchoolDaysBetween(args.today, due, args.registry);

  if (isPast) return `${schoolDays}d past due`;
  if (schoolDays === 0) return "Due today";
  return `${schoolDays}d left`;
}

function evalRowTone(args: {
  dueAt: string | null;
  today: Date;
  registry: ReturnType<typeof defaultCalendarRegistry>;
  terminal: boolean;
}): ActionRowTone {
  if (args.terminal) return "passing";
  if (!args.dueAt) return "neutral";
  const label = countdownLabel(args);
  if (label.includes("past due")) return "critical";
  if (
    label.includes("Due in 0") ||
    label.includes("Due in 1") ||
    label.includes("Due in 2") ||
    label.includes("Due in 3") ||
    label.includes("Due in 4") ||
    label.includes("Due in 5")
  ) {
    return "warning";
  }
  return "ready";
}

function prettyEvalType(t: string): string {
  return t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
