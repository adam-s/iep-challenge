import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { evaluations, reedRecords, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { deriveVisibility } from "@/lib/rights/derive";
import { getNow } from "@/lib/clock/now";
import { countSchoolDaysBetween } from "@/lib/deadlines/calendar";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";
import {
  EVALUATION_STATE_ORDER,
  nextEvaluationState,
  prettyState,
  type EvaluationSnapshot,
} from "@/lib/machines/evaluation";
import { TransitionButton } from "./TransitionButton";

const TYPE_LABEL: Record<string, string> = {
  initial_fie: "Initial FIE",
  reevaluation: "Triennial reevaluation",
  section_504_evaluation: "§504 evaluation",
};

export default async function EvaluationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");

  const db = getDb();
  const [evalRow] = await db
    .select({
      id: evaluations.id,
      studentId: evaluations.studentId,
      evaluationType: evaluations.evaluationType,
      state: evaluations.state,
      consentReceivedAt: evaluations.consentReceivedAt,
      reportDueAt: evaluations.reportDueAt,
      reportFinalizedAt: evaluations.reportFinalizedAt,
      eligibilityDeterminedAt: evaluations.eligibilityDeterminedAt,
      eligibilityOutcome: evaluations.eligibilityOutcome,
      assessmentsConducted: evaluations.assessmentsConducted,
      studentLegalName: students.legalName,
      studentPreferredName: students.preferredName,
      studentGrade: students.gradeLevel,
    })
    .from(evaluations)
    .innerJoin(students, eq(students.id, evaluations.studentId))
    .where(and(eq(evaluations.tenantId, tenantId), eq(evaluations.id, id)))
    .limit(1);
  if (!evalRow) notFound();

  // Rights gate.
  if (persona.kind !== "administrator") {
    const edges = await getTenantStoredEdges(tenantId);
    const scope = deriveVisibility(persona, edges);
    if (!scope.studentIds.has(evalRow.studentId)) notFound();
  }

  // REED record for context.
  const [reed] = await db
    .select()
    .from(reedRecords)
    .where(
      and(
        eq(reedRecords.tenantId, tenantId),
        eq(reedRecords.evaluationId, id),
      ),
    )
    .limit(1);

  const today = await getNow();
  const reportDue = evalRow.reportDueAt
    ? new Date(evalRow.reportDueAt + "T00:00:00Z")
    : null;
  const schoolDaysLeft =
    reportDue && evalRow.state !== "eligibility_determined"
      ? countSchoolDaysBetween(today, reportDue, defaultCalendarRegistry())
      : null;

  const snap: EvaluationSnapshot = {
    state: evalRow.state,
    consentReceivedAt: evalRow.consentReceivedAt
      ? evalRow.consentReceivedAt.toString()
      : null,
    reportDueAt: evalRow.reportDueAt ? evalRow.reportDueAt.toString() : null,
    reportFinalizedAt: evalRow.reportFinalizedAt
      ? evalRow.reportFinalizedAt.toString()
      : null,
    eligibilityDeterminedAt: evalRow.eligibilityDeterminedAt
      ? evalRow.eligibilityDeterminedAt.toString()
      : null,
    eligibilityOutcome: evalRow.eligibilityOutcome,
    assessmentsConducted: evalRow.assessmentsConducted,
  };
  const next = nextEvaluationState(snap);

  const studentName =
    evalRow.studentPreferredName ?? evalRow.studentLegalName;

  return (
    <div className="mx-auto w-full max-w-[80rem] space-y-6 px-6 py-6">
      <header className="space-y-2">
        <Link
          href="/evaluations"
          className="text-label text-status-info-fg hover:underline"
        >
          ← Pipeline
        </Link>
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          {TYPE_LABEL[evalRow.evaluationType] ?? evalRow.evaluationType} ·{" "}
          {studentName}
          {evalRow.studentGrade ? ` · Grade ${evalRow.studentGrade}` : ""}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {countdownHeadline(schoolDaysLeft, evalRow.state)}
        </h1>
      </header>

      <section
        aria-label="Pipeline"
        className="flex flex-wrap gap-2 rounded-lg border border-border-hairline bg-bg-surface px-4 py-3"
      >
        {EVALUATION_STATE_ORDER.map((s) => {
          const reached =
            EVALUATION_STATE_ORDER.indexOf(s) <=
            EVALUATION_STATE_ORDER.indexOf(evalRow.state);
          return (
            <span
              key={s}
              className={
                reached
                  ? "rounded-md bg-status-info-surface px-2 py-0.5 text-label font-medium text-status-info-fg"
                  : "rounded-md border border-border-hairline px-2 py-0.5 text-label text-fg-muted"
              }
            >
              {prettyState(s)}
            </span>
          );
        })}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-title font-heading text-fg-default">
                Review of existing evaluation data (REED)
              </h2>
              <a
                href={`/evaluations/${id}/reed`}
                className="text-label text-status-info-fg hover:underline"
              >
                {reed ? "Update REED →" : "Capture REED →"}
              </a>
            </div>
            <p className="mt-1 text-label text-fg-muted">
              34 CFR §300.305 — review existing data before testing.
            </p>
            {reed ? (
              <dl className="mt-3 grid gap-2 text-label">
                <Row
                  k="Conducted"
                  v={reed.conductedAt ? formatDate(reed.conductedAt) : "—"}
                />
                <Row
                  k="Attendees"
                  v={
                    reed.attendees.length === 0
                      ? "—"
                      : `${reed.attendees.length} member${reed.attendees.length === 1 ? "" : "s"}`
                  }
                />
                <Row
                  k="Additional assessments needed"
                  v={reed.additionalAssessmentsNeeded ? "Yes" : "No"}
                />
                {reed.rationale ? (
                  <Row k="Rationale" v={reed.rationale} />
                ) : null}
                {(reed.metadata as { evaluationAreas?: Record<string, { decision: string; rationale?: string }> })
                  ?.evaluationAreas ? (
                  <div className="mt-2 space-y-1 border-t border-border-hairline pt-2">
                    <p className="text-label uppercase tracking-wide text-fg-subtle">
                      §300.305 areas reviewed
                    </p>
                    {Object.entries(
                      (reed.metadata as { evaluationAreas: Record<string, { decision: string; rationale?: string }> })
                        .evaluationAreas,
                    ).map(([area, entry]) => (
                      <p key={area} className="text-label text-fg-default">
                        <span className="font-medium">{prettyArea(area)}:</span>{" "}
                        {prettyDecision(entry.decision)}
                        {entry.rationale ? ` — ${entry.rationale}` : ""}
                      </p>
                    ))}
                  </div>
                ) : null}
              </dl>
            ) : (
              <p className="mt-3 text-label text-fg-muted">
                No REED on record yet — capture one before drafting the report.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
            <h2 className="text-title font-heading text-fg-default">
              Assessments conducted
            </h2>
            {evalRow.assessmentsConducted.length === 0 ? (
              <p className="mt-2 text-label text-fg-muted">
                No assessments recorded.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {evalRow.assessmentsConducted.map((a, i) => (
                  <li key={i} className="text-label">
                    <span className="font-medium text-fg-default">
                      {a.instrument}
                    </span>{" "}
                    <span className="text-fg-muted">
                      · {a.kind} · {formatDate(a.conductedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {evalRow.eligibilityOutcome ? (
            <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
              <h2 className="text-title font-heading text-fg-default">
                Eligibility outcome
              </h2>
              <p className="mt-2 text-body text-fg-default">
                {evalRow.eligibilityOutcome}
              </p>
              {evalRow.eligibilityDeterminedAt ? (
                <p className="mt-1 text-micro text-fg-subtle">
                  Determined {formatDate(evalRow.eligibilityDeterminedAt)}
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
            <h3 className="text-label uppercase tracking-wide text-fg-subtle">
              Current state
            </h3>
            <p className="mt-1 text-title font-heading text-fg-default">
              {prettyState(evalRow.state)}
            </p>
            <dl className="mt-3 space-y-1 text-label">
              <Row
                k="Consent received"
                v={
                  evalRow.consentReceivedAt
                    ? formatDate(evalRow.consentReceivedAt)
                    : "—"
                }
              />
              <Row
                k="Report due"
                v={
                  evalRow.reportDueAt
                    ? formatDate(evalRow.reportDueAt)
                    : "—"
                }
              />
              <Row
                k="Report finalized"
                v={
                  evalRow.reportFinalizedAt
                    ? formatDate(evalRow.reportFinalizedAt)
                    : "—"
                }
              />
            </dl>
          </section>
          <TransitionButton
            evaluationId={evalRow.id}
            currentState={evalRow.state}
            nextState={next.ok ? next.to ?? null : null}
            blockedReason={next.ok ? null : next.reason ?? null}
          />
        </aside>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-fg-muted">{k}</dt>
      <dd className="font-numeric text-fg-default">{v}</dd>
    </div>
  );
}

const AREA_LABEL: Record<string, string> = {
  cognitive: "Cognitive",
  academic: "Academic achievement",
  behavioral: "Behavioral / social-emotional",
  motor: "Motor",
  communication: "Communication",
  health: "Health / medical",
  vocational: "Vocational / transition",
};
function prettyArea(area: string): string {
  return AREA_LABEL[area] ?? area;
}
const DECISION_LABEL: Record<string, string> = {
  no_additional_data_needed: "No additional data needed",
  additional_assessment_needed: "Additional assessment needed",
  existing_data_sufficient_with_team_input: "Existing data sufficient (team input)",
};
function prettyDecision(d: string): string {
  return DECISION_LABEL[d] ?? d;
}

function formatDate(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function countdownHeadline(
  schoolDaysLeft: number | null,
  state: string,
): string {
  if (state === "eligibility_determined") return "Eligibility determined.";
  if (schoolDaysLeft == null) return prettyState(state as never);
  if (schoolDaysLeft < 0) {
    const past = Math.abs(schoolDaysLeft);
    return `${past} school day${past === 1 ? "" : "s"} past deadline.`;
  }
  if (schoolDaysLeft === 0) return "Report due today.";
  return `${schoolDaysLeft} school day${schoolDaysLeft === 1 ? "" : "s"} until report due.`;
}
