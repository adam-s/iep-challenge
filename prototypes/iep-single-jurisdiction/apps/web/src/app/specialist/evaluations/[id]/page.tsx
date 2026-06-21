import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { SectionHeader } from "../../../../components/ui/section-header";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { specialistNav as nav } from "../../../../lib/specialist-nav";
import { DraftReportCard } from "./draft-report-card";
import { FinalizeReportCard } from "./finalize-report-card";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function EvaluationDetail({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "administrator"]);

  const { id: evaluationId } = await params;
  const services = await getServices();

  const evaluation = await services.evaluations.get(services.db, evaluationId);
  if (!evaluation) notFound();

  // Visibility: specialist sees evaluations for students in their scope.
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(evaluation.studentId)) {
    notFound();
  }

  const student = await services.students.getStudent(
    services.db,
    evaluation.studentId,
  );
  if (!student) notFound();

  const conductedBy = evaluation.conductedByPersonId
    ? (
        await services.directory.listUsersById(services.db, [
          evaluation.conductedByPersonId,
        ])
      )[0]
    : null;

  // REED row drives the finalize-report gate. The recordingGate
  // (OBL-006) requires at least one §300.305 area decision; a row
  // exists if and only if the REED form was submitted at least once
  // with one area decision (the form's own guard).
  const reedRecord =
    evaluation.state === "report_drafted"
      ? await services.evaluations.getReedForEvaluation(
          services.db,
          evaluationId,
        )
      : null;
  const reedHasAreaDecision = (() => {
    const meta = reedRecord?.metadata as
      | { evaluationAreas?: Record<string, { decision?: string }> }
      | null
      | undefined;
    const areas = meta?.evaluationAreas;
    if (!areas) return false;
    return Object.values(areas).some(
      (a) => a && typeof a.decision === "string" && a.decision.length > 0,
    );
  })();

  const now = new Date();
  const due = evaluation.reportDueAt ? new Date(evaluation.reportDueAt) : null;
  const days = due ? daysUntil(due, now) : null;
  const overdue = days !== null && days < 0;
  const soon = days !== null && days >= 0 && days <= 14;

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Specialist · Evaluation"
        title={`${student.givenName} ${student.familyName}`}
        description={`${evaluationTypeLabel(evaluation.evaluationType)} · ${stateLabel(evaluation.state)}`}
        actions={
          <a
            href="/specialist"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to queue
          </a>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <Timeline
          consentReceivedAt={evaluation.consentReceivedAt}
          reportDueAt={evaluation.reportDueAt}
          reportFinalizedAt={evaluation.reportFinalizedAt}
          eligibilityDeterminedAt={evaluation.eligibilityDeterminedAt}
          eligibilityOutcome={evaluation.eligibilityOutcome}
          state={evaluation.state}
          overdue={overdue}
          soon={soon}
          daysUntilDue={days}
        />
        <Assessments
          rows={evaluation.assessmentsConducted}
          conductedBy={
            conductedBy ? `${conductedBy.givenName} ${conductedBy.familyName}` : null
          }
          evaluationId={evaluationId}
        />
        {evaluation.state === "in_progress" ? (
          <section className="mt-9">
            <SectionHeader
              title="Next step"
              subtitle="Move the evaluation forward."
            />
            <DraftReportCard
              evaluationId={evaluationId}
              hasAssessment={
                Array.isArray(evaluation.assessmentsConducted) &&
                evaluation.assessmentsConducted.length > 0
              }
            />
          </section>
        ) : null}
        {evaluation.state === "report_drafted" ? (
          <section className="mt-9">
            <SectionHeader
              title="Next step"
              subtitle="Finalize the draft once the data review (REED) is on file."
            />
            <FinalizeReportCard
              evaluationId={evaluationId}
              hasReed={reedHasAreaDecision}
              hasReportDueAt={!!evaluation.reportDueAt}
            />
          </section>
        ) : null}
        {evaluation.state === "report_finalized" ? (
          <section className="mt-9">
            <SectionHeader
              title="Next step"
              subtitle="Close the evaluation with the team's decision."
            />
            <EligibilityStatusCard
              evaluationId={evaluationId}
              eligibilityOutcome={evaluation.eligibilityOutcome}
              eligibilityDeterminedAt={evaluation.eligibilityDeterminedAt}
            />
          </section>
        ) : null}
        {evaluation.state === "eligibility_determined" ? (
          <section className="mt-9">
            <SectionHeader
              title="Eligibility"
              subtitle="The team's determination is on file."
            />
            <EligibilityStatusCard
              evaluationId={evaluationId}
              eligibilityOutcome={evaluation.eligibilityOutcome}
              eligibilityDeterminedAt={evaluation.eligibilityDeterminedAt}
            />
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}

function Timeline({
  consentReceivedAt,
  reportDueAt,
  reportFinalizedAt,
  eligibilityDeterminedAt,
  eligibilityOutcome,
  state,
  overdue,
  soon,
  daysUntilDue,
}: {
  consentReceivedAt: string | null;
  reportDueAt: string | null;
  reportFinalizedAt: string | null;
  eligibilityDeterminedAt: string | null;
  eligibilityOutcome: string | null;
  state: string;
  overdue: boolean;
  soon: boolean;
  daysUntilDue: number | null;
}) {
  const stages: {
    label: string;
    date: string | null;
    done: boolean;
    tone?: "accent" | "warn" | "overdue";
    note?: string;
  }[] = [
    {
      label: "Consent received",
      date: consentReceivedAt,
      done: !!consentReceivedAt,
      note: consentReceivedAt
        ? undefined
        : "Parent permission required before the 45-school-day clock starts.",
    },
    {
      label: "Report due",
      date: reportDueAt,
      done: false,
      tone: overdue ? "overdue" : soon ? "warn" : "accent",
      note: reportDueAt
        ? `${daysUntilDue !== null ? formatDays(daysUntilDue) : ""}`
        : undefined,
    },
    {
      label: "Report finalized",
      date: reportFinalizedAt,
      done: !!reportFinalizedAt,
    },
    {
      label: "Eligibility determined",
      date: eligibilityDeterminedAt,
      done: !!eligibilityDeterminedAt,
      note: eligibilityOutcome ?? undefined,
    },
  ];

  return (
    <section className="mb-9">
      <SectionHeader
        title="Timeline"
        subtitle={`Current state: ${stateLabel(state)}`}
      />
      <ol
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {stages.map((stage, i) => {
          const toneBg =
            stage.tone === "overdue"
              ? "#fbe7e7"
              : stage.tone === "warn"
                ? "#fbf3e0"
                : stage.tone === "accent"
                  ? "#eef0fb"
                  : stage.done
                    ? "#eaf7f0"
                    : "#f0f0f3";
          const toneColor =
            stage.tone === "overdue"
              ? "#a13434"
              : stage.tone === "warn"
                ? "#7a5a17"
                : stage.tone === "accent"
                  ? "var(--shell-accent)"
                  : stage.done
                    ? "#1f6b3a"
                    : "var(--shell-muted)";
          return (
            <li
              key={stage.label}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                aria-hidden
                className="mt-1 h-2 w-2 shrink-0 rounded-full"
                style={{ background: toneColor }}
              />
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm font-medium"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {stage.label}
                </div>
                {stage.note ? (
                  <div
                    className="mt-0.5 text-xs"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {stage.note}
                  </div>
                ) : null}
              </div>
              <span
                className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] tabular-nums"
                style={{ background: toneBg, color: toneColor }}
              >
                {stage.date
                  ? new Date(stage.date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : stage.done
                    ? "—"
                    : "pending"}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

interface AssessmentEntry {
  kind: string;
  instrument: string;
  conductedAt: string;
}

function Assessments({
  rows,
  conductedBy,
  evaluationId,
}: {
  rows: AssessmentEntry[];
  conductedBy: string | null;
  evaluationId: string;
}) {
  return (
    <section className="mb-9">
      <header className="mb-3 flex items-baseline justify-between gap-4">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 18, color: "var(--shell-ink)" }}
        >
          Assessments conducted
        </h2>
        <div className="flex items-baseline gap-3">
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {conductedBy
              ? `${rows.length} on file · led by ${conductedBy}`
              : `${rows.length} on file`}
          </p>
          <a
            href={`/specialist/evaluations/${evaluationId}/reed`}
            className="text-xs font-medium"
            style={{ color: "var(--shell-accent)" }}
          >
            Capture data review
          </a>
          <a
            href={`/specialist/evaluations/${evaluationId}/assessments/new`}
            className="text-xs font-medium"
            style={{ color: "var(--shell-accent)" }}
          >
            + Add assessment
          </a>
        </div>
      </header>
      {rows.length === 0 ? (
        <div
          className="rounded-lg border bg-white px-4 py-6 text-center text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          No assessments logged yet. Add one as the team gathers data.
        </div>
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {rows.map((r, i) => (
            <li
              key={`${r.instrument}-${i}`}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                className="w-32 shrink-0 text-[11px] uppercase tracking-[0.06em]"
                style={{ color: "var(--shell-muted)" }}
              >
                {r.kind.replaceAll("_", " ")}
              </span>
              <div
                className="min-w-0 flex-1 text-sm"
                style={{ color: "var(--shell-ink)" }}
              >
                {r.instrument}
              </div>
              <span
                className="font-mono text-[11px] tabular-nums"
                style={{ color: "var(--shell-muted)" }}
              >
                {new Date(r.conductedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EligibilityStatusCard({
  evaluationId,
  eligibilityOutcome,
  eligibilityDeterminedAt,
}: {
  evaluationId: string;
  eligibilityOutcome: string | null;
  eligibilityDeterminedAt: string | null;
}) {
  const recorded = !!eligibilityOutcome;
  const href = `/specialist/evaluations/${evaluationId}/eligibility`;
  return (
    <div
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{
              color: recorded ? "#1f6b3a" : "var(--shell-accent)",
            }}
          >
            {recorded ? "On file · 34 CFR §300.306" : "Pending · 34 CFR §300.306"}
          </div>
          <h3
            className="mt-2 flex items-baseline gap-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            {recorded ? (
              <>
                <CheckCircle2
                  size={14}
                  strokeWidth={2}
                  style={{ color: "#1f6b3a", transform: "translateY(1px)" }}
                />
                Eligibility recorded
              </>
            ) : (
              <>Author the eligibility decision</>
            )}
          </h3>
          {recorded ? (
            <>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--shell-ink)" }}
              >
                {eligibilityOutcome}
              </p>
              {eligibilityDeterminedAt ? (
                <p
                  className="mt-2 font-mono text-[11px] tabular-nums"
                  style={{ color: "var(--shell-muted)" }}
                >
                  Determined{" "}
                  {new Date(eligibilityDeterminedAt).toLocaleDateString(
                    "en-US",
                    { month: "short", day: "numeric", year: "numeric" },
                  )}
                </p>
              ) : null}
            </>
          ) : (
            <p
              className="mt-1 text-sm leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              The committee and parent decide together whether the child has a
              disability and what they need educationally.
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <a
          href={href}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          {recorded ? "Edit decision" : "Open worksheet"}
        </a>
      </div>
    </div>
  );
}

function daysUntil(target: Date, now: Date): number {
  return Math.ceil((target.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
}

function formatDays(days: number): string {
  if (days === 0) return "due today";
  if (days === 1) return "due tomorrow";
  if (days === -1) return "1 day overdue";
  if (days < 0) return `${Math.abs(days)} days overdue`;
  return `${days} days from today`;
}

function evaluationTypeLabel(t: string): string {
  switch (t) {
    case "initial_fie":
      return "Initial full and individual evaluation";
    case "reevaluation":
      return "Reevaluation";
    case "section_504_evaluation":
      return "Section 504 evaluation";
    default:
      return t.replaceAll("_", " ");
  }
}

function stateLabel(state: string): string {
  switch (state) {
    case "consent_pending":
      return "Consent pending";
    case "in_progress":
      return "In progress";
    case "report_drafted":
      return "Report drafted";
    case "report_finalized":
      return "Report finalized";
    case "eligibility_determined":
      return "Eligibility determined";
    default:
      return state.replaceAll("_", " ");
  }
}
