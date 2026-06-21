import Link from "next/link";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goalMeasurements,
  goals,
  graphEdges,
  ieps,
  iepVersions,
  messages,
  persons,
  students,
} from "@/db/schema";
import { ContactLogPanel, type ContactLogEntry } from "./ContactLogPanel";
import { CaptureMeasurementInline } from "../../CaptureMeasurementInline";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  JustificationTrail,
  PageShell,
  ProblemList,
  StatusPill,
  VitalsTrendStrip,
  type ProblemListItem,
  type TrendStatus,
} from "@/components/primitives";
import {
  listOverdueIeps,
  listMissingNotices,
} from "@/db/queries/compliance";
import { findReturnedPwnForStudent } from "@/db/queries/pwn-returns";
import {
  getStudentAdminFocus,
  type AdminFocusKind,
  type AdminFocusStatus,
  type AdminFocusSummary,
} from "@/db/queries/admin-focus";
import {
  getStudentCaseManagerFocus,
  type CaseFocusKind,
  type CaseFocusStatus,
  type CaseFocusSummary,
} from "@/db/queries/case-manager-focus";
import {
  getStudentSpedTeacherFocus,
  type TeacherFocusKind,
  type TeacherFocusStatus,
  type TeacherFocusSummary,
} from "@/db/queries/sped-teacher-focus";
import { returnNotePreview } from "@/lib/pwn/returns";
import { cn } from "@/lib/utils";

type StudentPageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{
    adminFocus?: string;
    caseFocus?: string;
    teacherFocus?: string;
    goalId?: string;
    supportId?: string;
    lessonId?: string;
    iepVersionId?: string;
    delivered?: string;
  }>;
};

export default async function StudentOverviewPage({
  params,
  searchParams,
}: StudentPageProps) {
  const { id } = await params;
  const sp = (await searchParams) ?? {};
  const deliveredKind = sp.delivered ?? null;
  const requestedAdminFocus = parseAdminFocus(sp.adminFocus);
  const requestedCaseFocus = parseCaseFocus(sp.caseFocus);
  const requestedTeacherFocus = parseTeacherFocus(sp.teacherFocus);
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const today = await getNow();
  const db = getDb();

  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .where(and(eq(students.tenantId, tenantId), eq(students.id, id)))
    .limit(1);
  if (!student) return null; // layout calls notFound() — defensive

  const [activeVersion] = await db
    .select({ id: iepVersions.id, effectiveAt: iepVersions.effectiveAt })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(ieps.studentId, id),
        eq(iepVersions.approvalState, "effective"),
        isNull(iepVersions.supersededAt),
      ),
    )
    .limit(1);

  // Goals + most recent ~6 measurements per goal.
  const goalRows = activeVersion
    ? await db
        .select({
          id: goals.id,
          domain: goals.domain,
          statement: goals.statement,
          target: goals.target,
        })
        .from(goals)
        .where(
          and(
            eq(goals.tenantId, tenantId),
            eq(goals.iepVersionId, activeVersion.id),
          ),
        )
    : [];

  const goalIds = goalRows.map((g) => g.id);
  const measurements = goalIds.length
    ? await db
        .select({
          goalId: goalMeasurements.goalId,
          capturedAt: goalMeasurements.capturedAt,
          value: goalMeasurements.value,
        })
        .from(goalMeasurements)
        .where(
          and(
            eq(goalMeasurements.tenantId, tenantId),
            inArray(goalMeasurements.goalId, goalIds),
          ),
        )
        .orderBy(desc(goalMeasurements.capturedAt))
    : [];

  const measurementsByGoal = new Map<
    string,
    Array<{ capturedAt: string; value: string | null }>
  >();
  for (const m of measurements) {
    const arr = measurementsByGoal.get(m.goalId) ?? [];
    arr.push({ capturedAt: m.capturedAt.toISOString(), value: m.value });
    measurementsByGoal.set(m.goalId, arr);
  }

  // Group goals by domain so the body reads as a multi-disciplinary care plan.
  const domains = new Map<string, typeof goalRows>();
  for (const g of goalRows) {
    const d = g.domain || "Other";
    const arr = domains.get(d) ?? [];
    arr.push(g);
    domains.set(d, arr);
  }

  // Problem list — overdue review + unacknowledged notices for THIS student.
  const [overdueAll, missingAll, returnedPwnForStudent] = await Promise.all([
    listOverdueIeps(tenantId, today),
    listMissingNotices(tenantId),
    findReturnedPwnForStudent(tenantId, persona.personId, id),
  ]);
  const overdueForStudent = overdueAll.find((r) => r.studentId === id);
  const missingForStudent = missingAll.filter((r) => r.studentId === id);

  const problems: ProblemListItem[] = [];
  if (returnedPwnForStudent) {
    problems.push({
      headline: "PWN returned by admin",
      status: "warning",
      detail: `“${returnNotePreview(returnedPwnForStudent.latestReturn.note, 80)}”`,
    });
  }
  if (overdueForStudent && overdueForStudent.annualReviewDueAt) {
    problems.push({
      headline: `Annual review overdue (${overdueForStudent.daysOverdue}d)`,
      status: "overdue",
      detail: `Was due ${formatAbsolute(overdueForStudent.annualReviewDueAt)}`,
    });
  }
  if (missingForStudent.length > 0) {
    problems.push({
      headline:
        missingForStudent.length === 1
          ? "1 implementer hasn't acknowledged the plan"
          : `${missingForStudent.length} implementers haven't acknowledged`,
      status: "warning",
      detail: missingForStudent
        .slice(0, 3)
        .map((m) => m.recipientName)
        .join(", "),
    });
  }

  // Stale-data flags: any goal with no measurement in 30+ days.
  let staleGoalCount = 0;
  for (const g of goalRows) {
    const ms = measurementsByGoal.get(g.id) ?? [];
    if (ms.length === 0) {
      staleGoalCount++;
      continue;
    }
    const newest = new Date(ms[0].capturedAt).getTime();
    const ageDays = Math.floor((today.getTime() - newest) / 86_400_000);
    if (ageDays > 30) staleGoalCount++;
  }
  if (staleGoalCount > 0) {
    problems.push({
      headline:
        staleGoalCount === 1
          ? "1 goal has stale measurements (30d+)"
          : `${staleGoalCount} goals have stale measurements (30d+)`,
      status: "warning",
    });
  }

  // Justification — what edge connects the actor to this student?
  const justification = await deriveJustification(
    tenantId,
    persona.personId,
    id,
    persona.kind === "administrator",
  );

  // Contact-log entries — CM-only surface (Cluster 13). Pull newest first;
  // resolve sender display name in one extra select.
  const showContactLog = persona.kind === "case_manager";
  let contactLogEntries: ContactLogEntry[] = [];
  if (showContactLog) {
    const rows = await db
      .select({
        id: messages.id,
        sentAt: messages.sentAt,
        contactMode: messages.contactMode,
        outcome: messages.outcome,
        body: messages.body,
        metadata: messages.metadata,
        senderPersonId: messages.senderPersonId,
      })
      .from(messages)
      .where(
        and(
          eq(messages.tenantId, tenantId),
          eq(messages.studentId, id),
          eq(messages.kind, "contact_log_entry"),
        ),
      )
      .orderBy(desc(messages.sentAt))
      .limit(50);
    const senderIds = [...new Set(rows.map((r) => r.senderPersonId))];
    const senderRows = senderIds.length
      ? await db
          .select({ id: persons.id, displayName: persons.displayName })
          .from(persons)
          .where(inArray(persons.id, senderIds))
      : [];
    const nameById = new Map(senderRows.map((s) => [s.id, s.displayName]));
    contactLogEntries = rows.map((r) => {
      const meta = (r.metadata ?? {}) as {
        contactName?: string;
        contactRelationship?: string | null;
      };
      return {
        id: r.id,
        sentAt: r.sentAt.toISOString(),
        contactMode: r.contactMode,
        outcome: r.outcome,
        body: r.body,
        senderName: nameById.get(r.senderPersonId) ?? null,
        contactName: meta.contactName ?? null,
        contactRelationship: meta.contactRelationship ?? null,
      };
    });
  }

  const deliveredBanner = deliveredKind
    ? {
        pwn: {
          headline: "Delivered · what's next?",
          detail: `PWN signed and sent for ${student.preferredName ?? student.legalName}. Review your queue for the next action.`,
        },
        "progress-report": {
          headline: "Sent to family · review the next student?",
          detail: `Progress report delivered for ${student.preferredName ?? student.legalName}.`,
        },
      }[deliveredKind] ?? null
    : null;
  const adminFocus =
    persona.kind === "administrator" && requestedAdminFocus
      ? await getStudentAdminFocus(tenantId, id, requestedAdminFocus, today)
      : null;
  const caseFocus =
    persona.kind === "case_manager" && requestedCaseFocus
      ? await getStudentCaseManagerFocus(
          tenantId,
          id,
          persona.personId,
          requestedCaseFocus,
          today,
        )
      : null;
  const teacherFocus =
    persona.kind === "special_ed_teacher" && requestedTeacherFocus
      ? await getStudentSpedTeacherFocus(
          tenantId,
          id,
          {
            kind: requestedTeacherFocus,
            goalId: sp.goalId,
            supportId: sp.supportId,
            iepVersionId: sp.iepVersionId,
            lessonId: sp.lessonId,
          },
          today,
        )
      : null;

  return (
    <PageShell density="compact">
      {adminFocus ? <AdminFocusBanner summary={adminFocus} /> : null}
      {caseFocus ? <CaseFocusBanner summary={caseFocus} /> : null}
      {teacherFocus ? <TeacherFocusBanner summary={teacherFocus} /> : null}
      {deliveredBanner ? (
        <section
          aria-label={deliveredBanner.headline}
          className="mb-4 flex items-start gap-3 rounded-lg border border-status-ok-border bg-status-ok-surface px-4 py-3"
        >
          <span aria-hidden className="text-status-ok-fg">✓</span>
          <div className="flex-1">
            <p className="text-body font-medium text-status-ok-fg">
              {deliveredBanner.headline}
            </p>
            <p className="text-label text-status-ok-fg/80">
              {deliveredBanner.detail}
            </p>
          </div>
          <Link
            href="/"
            className="text-label font-medium text-status-ok-fg underline-offset-2 hover:underline"
          >
            Open queue →
          </Link>
        </section>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-8">
          {goalRows.length === 0 ? (
            <section className="rounded-lg border border-border-hairline bg-bg-surface p-8 text-center text-body text-fg-muted">
              No active IEP goals on file yet.
            </section>
          ) : (
            <section aria-label="Goals" className="space-y-6">
              {[...domains.entries()].map(([domain, gs]) => (
                <div key={domain} className="space-y-2">
                  <h2 className="text-label uppercase tracking-wide text-fg-subtle">
                    {prettyDomain(domain)}
                  </h2>
                  <div className="space-y-3">
                    {gs.map((g) => {
                      const ms = (measurementsByGoal.get(g.id) ?? [])
                        .slice(0, 8)
                        .reverse();
                      const newest = ms[ms.length - 1]?.capturedAt;
                      const daysSince = newest
                        ? Math.floor(
                            (today.getTime() - new Date(newest).getTime()) /
                              86_400_000,
                          )
                        : null;
                      const status: TrendStatus =
                        daysSince == null
                          ? "info"
                          : daysSince > 21
                            ? "overdue"
                            : daysSince > 7
                              ? "warning"
                              : "ok";
                      return (
                        <article
                          key={g.id}
                          className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4"
                        >
                          <p className="text-body text-fg-default">
                            {g.statement}
                          </p>
                          <VitalsTrendStrip
                            points={ms}
                            target={g.target}
                            daysSinceLastCapture={daysSince}
                            status={status}
                          />
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}

          {activeVersion ? (
            <Card>
              <CardContent>
              <div className="flex items-baseline justify-between">
                <h3 className="text-title font-heading text-fg-default">
                  Current plan
                </h3>
                <Link
                  href={`/ieps/${activeVersion.id}`}
                  className="text-label font-medium text-status-info-fg hover:underline"
                >
                  Open IEP →
                </Link>
              </div>
              <p className="mt-1 text-label text-fg-muted">
                Effective {formatAbsolute(activeVersion.effectiveAt.toISOString())}
                . Includes {goalRows.length} goal
                {goalRows.length === 1 ? "" : "s"} across {domains.size} domain
                {domains.size === 1 ? "" : "s"}.
              </p>
              </CardContent>
            </Card>
          ) : null}

          {showContactLog ? (
            <ContactLogPanel
              studentId={id}
              entries={contactLogEntries}
            />
          ) : null}
        </div>

        <aside className="space-y-4">
          <ProblemList items={problems} />
          <JustificationTrail
            actorName={persona.displayName}
            predicateLabel={justification.predicateLabel}
            subjectName={student.preferredName ?? student.legalName}
            basis={justification.basis}
          />
        </aside>
      </div>
    </PageShell>
  );
}

function AdminFocusBanner({ summary }: { summary: AdminFocusSummary }) {
  return (
    <section
      data-admin-focus
      aria-label="Administrator focus"
      className={cn(
        "mb-4 rounded-xl border bg-bg-surface p-4 shadow-sm",
        summary.status === "overdue"
          ? "border-status-overdue-border"
          : summary.status === "warning"
            ? "border-status-warning-border"
            : "border-border-hairline",
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl space-y-1">
          <p className="text-label uppercase tracking-wide text-fg-subtle">
            Opened from administrator queue
          </p>
          <h2 className="text-title font-heading text-fg-default">
            {summary.headline}
          </h2>
          <p className="text-body text-fg-muted">{summary.detail}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/"
            className="rounded-md border border-border-hairline px-3 py-2 text-label font-medium text-fg-muted hover:bg-bg-muted hover:text-fg-default"
          >
            Back to overview
          </Link>
          <Link
            href={summary.action.href}
            className="rounded-md bg-fg-default px-3 py-2 text-label font-medium text-bg-surface hover:opacity-90"
          >
            {summary.action.label}
          </Link>
        </div>
      </div>
      <dl className="mt-4 grid gap-2 md:grid-cols-4">
        {summary.facts.map((fact) => (
          <div
            key={`${fact.label}-${fact.value}`}
            className="rounded-md border border-border-hairline bg-bg-muted/35 p-3"
          >
            <dt className="text-label uppercase tracking-wide text-fg-subtle">
              {fact.label}
            </dt>
            <dd className={cn("mt-1 text-body text-fg-default", factTone(fact.status))}>
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function factTone(status?: AdminFocusStatus): string | undefined {
  if (status === "overdue") return "text-status-overdue-fg";
  if (status === "warning") return "text-status-warning-fg";
  if (status === "ok") return "text-status-ok-fg";
  if (status === "info") return "text-status-info-fg";
  return undefined;
}

function parseAdminFocus(value: string | undefined): AdminFocusKind | null {
  if (value === "records" || value === "section504" || value === "transfer") {
    return value;
  }
  return null;
}

function parseCaseFocus(value: string | undefined): CaseFocusKind | null {
  if (
    value === "returnedPwn" ||
    value === "annualReview" ||
    value === "missingAcknowledgement" ||
    value === "revisionFlag"
  ) {
    return value;
  }
  return null;
}

function parseTeacherFocus(value: string | undefined): TeacherFocusKind | null {
  if (
    value === "goalEvidence" ||
    value === "supportDelivery" ||
    value === "newAssignment"
  ) {
    return value;
  }
  return null;
}

function TeacherFocusBanner({ summary }: { summary: TeacherFocusSummary }) {
  const g = summary.goalCapture;
  const trendStatus: TrendStatus =
    g == null || g.daysSinceLastCapture == null || g.daysSinceLastCapture > 21
      ? "overdue"
      : g.daysSinceLastCapture > 7
        ? "warning"
        : "ok";
  return (
    <section
      data-teacher-focus
      aria-label="Teacher focus"
      className={cn(
        "mb-4 rounded-xl border bg-bg-surface p-4 shadow-sm",
        summary.status === "overdue"
          ? "border-status-overdue-border"
          : summary.status === "warning"
            ? "border-status-warning-border"
            : "border-border-hairline",
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl space-y-1">
          <p className="text-label uppercase tracking-wide text-fg-subtle">
            Opened from today’s instructional work
          </p>
          <h2 className="text-title font-heading text-fg-default">
            {summary.headline}
          </h2>
          <p className="text-body text-fg-muted">{summary.detail}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/"
            className="rounded-md border border-border-hairline px-3 py-2 text-label font-medium text-fg-muted hover:bg-bg-muted hover:text-fg-default"
          >
            Back to overview
          </Link>
          <Link
            href={summary.action.href}
            className="rounded-md bg-fg-default px-3 py-2 text-label font-medium text-bg-surface hover:opacity-90"
          >
            {summary.action.label}
          </Link>
        </div>
      </div>
      <dl className="mt-4 grid gap-2 md:grid-cols-4">
        {summary.facts.map((fact, i) => (
          <div
            key={`${fact.label}-${i}`}
            className="rounded-md border border-border-hairline bg-bg-muted/35 p-3"
          >
            <dt className="text-label uppercase tracking-wide text-fg-subtle">
              {fact.label}
            </dt>
            <dd className={cn("mt-1 text-body text-fg-default", teacherFactTone(fact.status))}>
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
      {g ? (
        <div className="mt-4 rounded-md border border-border-hairline bg-bg-surface p-3">
          <p className="text-label uppercase tracking-wide text-fg-subtle">
            Capture a probe
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <VitalsTrendStrip
                points={
                  g.lastCapturedAt && g.lastValue != null
                    ? [{ capturedAt: g.lastCapturedAt, value: g.lastValue }]
                    : []
                }
                target={g.target}
                daysSinceLastCapture={g.daysSinceLastCapture}
                status={trendStatus}
              />
            </div>
            <CaptureMeasurementInline goalId={g.goalId} />
          </div>
        </div>
      ) : null}
    </section>
  );
}

function teacherFactTone(status?: TeacherFocusStatus): string | undefined {
  if (status === "overdue") return "text-status-overdue-fg";
  if (status === "warning") return "text-status-warning-fg";
  if (status === "ok") return "text-status-ok-fg";
  if (status === "info") return "text-status-info-fg";
  return undefined;
}

function CaseFocusBanner({ summary }: { summary: CaseFocusSummary }) {
  return (
    <section
      data-case-focus
      aria-label="Case manager focus"
      className={cn(
        "mb-4 rounded-xl border bg-bg-surface p-4 shadow-sm",
        summary.status === "overdue"
          ? "border-status-overdue-border"
          : summary.status === "warning"
            ? "border-status-warning-border"
            : "border-border-hairline",
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl space-y-1">
          <p className="text-label uppercase tracking-wide text-fg-subtle">
            Opened from today’s stewardship
          </p>
          <h2 className="text-title font-heading text-fg-default">
            {summary.headline}
          </h2>
          <p className="text-body text-fg-muted">{summary.detail}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/"
            className="rounded-md border border-border-hairline px-3 py-2 text-label font-medium text-fg-muted hover:bg-bg-muted hover:text-fg-default"
          >
            Back to overview
          </Link>
          <Link
            href={summary.action.href}
            className="rounded-md bg-fg-default px-3 py-2 text-label font-medium text-bg-surface hover:opacity-90"
          >
            {summary.action.label}
          </Link>
        </div>
      </div>
      <dl className="mt-4 grid gap-2 md:grid-cols-4">
        {summary.facts.map((fact, i) => (
          <div
            key={`${fact.label}-${i}`}
            className="rounded-md border border-border-hairline bg-bg-muted/35 p-3"
          >
            <dt className="text-label uppercase tracking-wide text-fg-subtle">
              {fact.label}
            </dt>
            <dd className={cn("mt-1 text-body text-fg-default", caseFactTone(fact.status))}>
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function caseFactTone(status?: CaseFocusStatus): string | undefined {
  if (status === "overdue") return "text-status-overdue-fg";
  if (status === "warning") return "text-status-warning-fg";
  if (status === "ok") return "text-status-ok-fg";
  if (status === "info") return "text-status-info-fg";
  return undefined;
}

function formatAbsolute(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const DOMAIN_LABEL: Record<string, string> = {
  reading: "Reading",
  mathematics: "Mathematics",
  written_expression: "Written expression",
  speech_language: "Speech & language",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  social_emotional: "Social-emotional",
  behavior: "Behavior",
  functional: "Functional",
  transition: "Transition",
};

function prettyDomain(d: string): string {
  return (
    DOMAIN_LABEL[d] ??
    d.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

const PREDICATE_LABEL: Record<string, string> = {
  CASE_MANAGES: "case manager",
  PROVIDES_SERVICE_TO: "providing services",
  TEACHES: "teacher",
  RESPONSIBLE_FOR: "responsible",
  IS_LEGAL_PARTY_FOR: "parent",
  MEMBER_OF: "team member",
};

async function deriveJustification(
  tenantId: string,
  personId: string,
  studentId: string,
  isAdmin: boolean,
): Promise<{ predicateLabel: string; basis?: string }> {
  if (isAdmin) {
    return {
      predicateLabel: "an administrator",
      basis: "Administrators see every student in this tenant.",
    };
  }
  const db = getDb();
  const rows = await db
    .select({
      predicate: graphEdges.predicate,
      startAt: graphEdges.startAt,
      sourceBasis: graphEdges.sourceBasis,
    })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.subjectId, personId),
        eq(graphEdges.objectId, studentId),
      ),
    );
  // Optional: resolve actor display name once for completeness.
  void persons;
  const best =
    rows.find((r) => r.predicate === "CASE_MANAGES") ??
    rows.find((r) => r.predicate === "PROVIDES_SERVICE_TO") ??
    rows.find((r) => r.predicate === "TEACHES") ??
    rows.find((r) => r.predicate === "IS_LEGAL_PARTY_FOR") ??
    rows[0];
  if (!best) {
    return {
      predicateLabel: "in the team",
      basis: "Connected via an indirect relationship.",
    };
  }
  return {
    predicateLabel: PREDICATE_LABEL[best.predicate] ?? "on the team",
    basis: best.startAt
      ? `Active since ${best.startAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.`
      : undefined,
  };
}
