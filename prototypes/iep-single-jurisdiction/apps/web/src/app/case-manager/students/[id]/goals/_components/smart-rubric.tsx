"use client";

// SMART live-rubric side panel. Reads goal-form state via React props
// and grades each dimension as the case manager types. Advisory only —
// the form submit gate is unchanged; this layer adds the substantive
// signal (Endrew F. progress-appropriate standard / OBL-068) on top of
// the existing structural floor (OBL-011 baseline + target).
//
// Each row maps to one SMART criterion. The check is a deterministic
// heuristic against the live text — passing the rubric is not a legal
// guarantee; it's a writer's prompt that the goal is tight enough to
// land in a plan that aims at meaningful progress.

import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CircleIcon,
  ScaleIcon,
} from "lucide-react";
import { DisclosureCard } from "@iep/ui";

export type SmartSignal = "pass" | "warn" | "fail";

export interface SmartRubricInput {
  statement: string;
  baseline: string;
  target: string;
  measurementMethod: string;
  reportingCadence: string;
  timeframe: string;
  conditions: string;
  behavior: string;
  criterion: string;
}

export interface SmartRubricRow {
  key: "specific" | "measurable" | "achievable" | "relevant" | "time-bound";
  label: string;
  signal: SmartSignal;
  reason: string;
}

// Cheap, deterministic checks. None of these constitute legal review;
// they're writer-side prompts so a structurally-complete goal also
// reads as substantively tight (Endrew F. — "progress appropriate in
// light of the child's circumstances").
export function evaluateSmart(input: SmartRubricInput): SmartRubricRow[] {
  const statement = input.statement.trim();
  const lower = statement.toLowerCase();
  const hasStatement = statement.length > 0;

  // Specific — the statement names a behavior/action and a condition.
  const behaviorWords =
    /\b(read|write|solve|identify|use|produce|respond|attend|complete|demonstrate|apply|explain|listen|speak|count|compute|measure|decode|encode|articulate)\w*\b/;
  const conditionFromNarrative = input.conditions.trim().length > 0;
  const conditionInStatement = /\b(given|when|during|using|with|across)\b/.test(
    lower,
  );
  const behaviorMet =
    behaviorWords.test(lower) || input.behavior.trim().length > 0;
  const conditionMet = conditionFromNarrative || conditionInStatement;
  const specificSignal: SmartSignal = !hasStatement
    ? "fail"
    : behaviorMet && conditionMet
      ? "pass"
      : behaviorMet || conditionMet
        ? "warn"
        : "fail";
  const specificReason = !hasStatement
    ? "Add a goal statement to begin."
    : behaviorMet && conditionMet
      ? "Names what the student will do and the conditions for it."
      : !behaviorMet
        ? "Add an observable verb (read, solve, identify, write…)."
        : "Add the conditions — e.g., 'given grade-level passages…'.";

  // Measurable — there's a unit + number + a measurement method.
  const hasNumber = /\d/.test(statement);
  const hasUnit =
    /\b(\d+\s*%|\d+\s*(of|out of)\s*\d+|words per minute|wpm|wcpm|per minute|times|trials|consecutive|consecutively|opportunities)\b/i.test(
      statement,
    );
  const hasMethod = input.measurementMethod.trim().length > 0;
  const hasCriterion = input.criterion.trim().length > 0;
  const measurableSignal: SmartSignal = !hasStatement
    ? "fail"
    : (hasNumber && hasUnit && (hasMethod || hasCriterion))
      ? "pass"
      : hasNumber || hasUnit || hasMethod
        ? "warn"
        : "fail";
  const measurableReason = !hasStatement
    ? "Add a goal statement to begin."
    : measurableSignal === "pass"
      ? "Quantified criterion paired with a measurement method."
      : !hasNumber
        ? "Add a number — accuracy, rate, frequency."
        : !hasUnit
          ? "Pair the number with a unit (% accuracy, wpm, X of Y trials)."
          : "Name the measurement source (probe, observation, work sample).";

  // Achievable — baseline + target both present so a slope can be read.
  const hasBaseline = input.baseline.trim().length > 0;
  const hasTarget = input.target.trim().length > 0;
  const achievableSignal: SmartSignal =
    hasBaseline && hasTarget ? "pass" : hasBaseline || hasTarget ? "warn" : "fail";
  const achievableReason =
    hasBaseline && hasTarget
      ? "Baseline and target both stated — the slope is legible."
      : !hasBaseline && !hasTarget
        ? "Add baseline and target so progress can be graphed."
        : !hasBaseline
          ? "Add the baseline so the gain is interpretable."
          : "Add the target — what success looks like.";

  // Relevant — domain agrees with the language of the statement, or a
  // domain word appears at all.
  const domainWords =
    /\b(reading|writing|math|mathematics|social|emotional|behavior|behavioral|communication|language|speech|articulation|fine motor|gross motor|self-?regulation|adaptive|functional)\b/i;
  const relevantSignal: SmartSignal = !hasStatement
    ? "fail"
    : domainWords.test(statement)
      ? "pass"
      : "warn";
  const relevantReason = !hasStatement
    ? "Add a goal statement to begin."
    : relevantSignal === "pass"
      ? "Ties to a named developmental or academic domain."
      : "Tie the goal to a domain the present-levels statement names.";

  // Time-bound — a date, month + year, or "by [duration]" appears.
  const monthYear =
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(19|20)\d{2}\b/i;
  const isoDate = /\b(19|20)\d{2}-\d{1,2}(-\d{1,2})?\b/;
  const byDuration =
    /\bby\s+(end of|the end of|the next|next|the|\d+\s*(week|month|quarter|year|trimester|semester|day|grading period)s?)/i;
  const hasTimeframeField = input.timeframe.trim().length > 0;
  const hasCadence = input.reportingCadence.trim().length > 0;
  const timeMatch =
    monthYear.test(statement) ||
    isoDate.test(statement) ||
    byDuration.test(statement) ||
    hasTimeframeField;
  const timeBoundSignal: SmartSignal = !hasStatement
    ? "fail"
    : timeMatch && hasCadence
      ? "pass"
      : timeMatch || hasCadence
        ? "warn"
        : "fail";
  const timeBoundReason = !hasStatement
    ? "Add a goal statement to begin."
    : timeBoundSignal === "pass"
      ? "Deadline plus a reporting cadence — the trend is readable."
      : !timeMatch
        ? "Add a deadline (e.g., 'by June 2026' or set the Timeframe field)."
        : "Add a reporting cadence (weekly, biweekly, monthly)…";

  return [
    {
      key: "specific",
      label: "Specific",
      signal: specificSignal,
      reason: specificReason,
    },
    {
      key: "measurable",
      label: "Measurable",
      signal: measurableSignal,
      reason: measurableReason,
    },
    {
      key: "achievable",
      label: "Achievable",
      signal: achievableSignal,
      reason: achievableReason,
    },
    {
      key: "relevant",
      label: "Relevant",
      signal: relevantSignal,
      reason: relevantReason,
    },
    {
      key: "time-bound",
      label: "Time-bound",
      signal: timeBoundSignal,
      reason: timeBoundReason,
    },
  ];
}

export function SmartRubric({ input }: { input: SmartRubricInput }) {
  const rows = evaluateSmart(input);
  const passCount = rows.filter((r) => r.signal === "pass").length;
  const allPass = passCount === rows.length;
  const anyFail = rows.some((r) => r.signal === "fail");

  return (
    <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
      <section
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <header
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: "1px solid var(--shell-hairline)" }}
        >
          <div className="flex items-center gap-2">
            <ScaleIcon
              size={12}
              strokeWidth={1.75}
              style={{ color: "var(--shell-muted)" }}
            />
            <h3
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Live check · SMART
            </h3>
          </div>
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
            style={{
              background: allPass
                ? "rgba(58,142,96,0.12)"
                : anyFail
                  ? "#fdecec"
                  : "#fdf6ec",
              color: allPass ? "#1f6f44" : anyFail ? "#8a2a2a" : "#8a6a2a",
            }}
          >
            {allPass
              ? "All five — tight"
              : `${passCount} of ${rows.length}`}
          </span>
        </header>
        <ul>
          {rows.map((row) => (
            <li key={row.key}>
              <RubricRow row={row} />
            </li>
          ))}
        </ul>
        <footer
          className="px-4 py-2 text-[11px]"
          style={{
            borderTop: "1px solid var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          Advisory · the rubric guides; it doesn&rsquo;t gate the form.
        </footer>
      </section>

      <DisclosureCard
        audience="staff"
        headline="Why SMART matters here"
        summary={
          <>
            The Supreme Court&rsquo;s <em>Endrew F.</em> standard asks whether
            the plan is &ldquo;reasonably calculated to enable a child to make
            progress appropriate in light of the child&rsquo;s circumstances.&rdquo;
            A SMART goal makes that progress legible — every check above is a
            way to ask whether the writer can tell, later, that progress
            happened.
          </>
        }
        citation={{
          ref: "Endrew F. v. Douglas Cnty. Sch. Dist. RE-1, 580 U.S. 386 (2017) · OBL-068",
          text: "When all is said and done, a student offered an educational program providing 'merely more than de minimis' progress from year to year can hardly be said to have been offered an education at all. For children with disabilities, receiving instruction that aims so low would be tantamount to 'sitting idly . . . awaiting the time when they were old enough to drop out.' The IDEA demands more. It requires an educational program reasonably calculated to enable a child to make progress appropriate in light of the child's circumstances.",
        }}
      />
    </aside>
  );
}

function RubricRow({ row }: { row: SmartRubricRow }) {
  return (
    <div
      className="flex items-start gap-3 px-4 py-3"
      style={{ borderTop: "1px solid var(--shell-hairline)" }}
    >
      <span
        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
        style={{
          background:
            row.signal === "pass"
              ? "rgba(58,142,96,0.16)"
              : row.signal === "warn"
                ? "rgba(202,138,4,0.14)"
                : "#f4f4f7",
          color:
            row.signal === "pass"
              ? "#1f6f44"
              : row.signal === "warn"
                ? "#8a6a2a"
                : "var(--shell-muted)",
        }}
        aria-label={`${row.label}: ${row.signal}`}
      >
        {row.signal === "pass" ? (
          <CheckCircle2Icon size={13} strokeWidth={1.75} />
        ) : row.signal === "warn" ? (
          <AlertTriangleIcon size={13} strokeWidth={1.75} />
        ) : (
          <CircleIcon size={13} strokeWidth={1.75} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {row.label}
        </div>
        <p
          className="mt-0.5 text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {row.reason}
        </p>
      </div>
    </div>
  );
}
