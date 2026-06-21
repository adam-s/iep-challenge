"use client";

import { SavedIndicator } from "@iep/ui";
import { CalendarCheck, RefreshCw } from "lucide-react";
import { useActionState, useState } from "react";
import {
  recordAnnualReviewAction,
  recordReevaluationAction,
  type CompletionState,
} from "./actions";

const MS_PER_DAY = 86_400_000;
const REEVAL_WARN_DAYS = 90;
const REVIEW_WARN_DAYS = 30;

interface SchedulingActionsProps {
  planId: string;
  todayIso: string;
  nextReevaluationDueAt: string | null;
  nextAnnualReviewAt: string | null;
}

// Periodic-review completion forms. The card surfaces an inline
// "Record completion" form for whichever clock is inside its warn
// window (or overdue) — no affordance when both clocks are still
// distant, so the surface stays calm except when it has work to do.

export function SchedulingActions({
  planId,
  todayIso,
  nextReevaluationDueAt,
  nextAnnualReviewAt,
}: SchedulingActionsProps) {
  const today = new Date(todayIso);
  const reevalDays = daysUntil(nextReevaluationDueAt, today);
  const reviewDays = daysUntil(nextAnnualReviewAt, today);
  const reevalActionable =
    reevalDays !== null && reevalDays <= REEVAL_WARN_DAYS;
  const reviewActionable =
    reviewDays !== null && reviewDays <= REVIEW_WARN_DAYS;

  if (!reevalActionable && !reviewActionable) {
    return (
      <section
        className="mt-5 rounded-lg border bg-white p-5 text-sm md:p-6"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        Both review clocks are still distant. Completion forms appear
        here within {REVIEW_WARN_DAYS} days of the annual review and{" "}
        {REEVAL_WARN_DAYS} days of the periodic reevaluation.
      </section>
    );
  }

  return (
    <section
      className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2"
      aria-label="Scheduling actions"
    >
      {reviewActionable && (
        <CompletionCard
          icon={<CalendarCheck size={13} strokeWidth={1.75} />}
          title="Record annual review"
          subtitle="OBL-067 · district practice"
          dueAt={nextAnnualReviewAt!}
          daysUntil={reviewDays!}
          warnDays={REVIEW_WARN_DAYS}
          planId={planId}
          todayIso={todayIso}
          formAction={recordAnnualReviewAction}
          submitLabel="Record annual review"
        />
      )}
      {reevalActionable && (
        <CompletionCard
          icon={<RefreshCw size={13} strokeWidth={1.75} />}
          title="Record reevaluation"
          subtitle="OBL-065 · §104.35(d) periodic"
          dueAt={nextReevaluationDueAt!}
          daysUntil={reevalDays!}
          warnDays={REEVAL_WARN_DAYS}
          planId={planId}
          todayIso={todayIso}
          formAction={recordReevaluationAction}
          submitLabel="Record reevaluation"
          showCadence
        />
      )}
    </section>
  );
}

function CompletionCard({
  icon,
  title,
  subtitle,
  dueAt,
  daysUntil,
  warnDays,
  planId,
  todayIso,
  formAction,
  submitLabel,
  showCadence,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  dueAt: string;
  daysUntil: number;
  warnDays: number;
  planId: string;
  todayIso: string;
  formAction: (
    prev: CompletionState,
    fd: FormData,
  ) => Promise<CompletionState>;
  submitLabel: string;
  showCadence?: boolean;
}) {
  const [state, action, pending] = useActionState<CompletionState, FormData>(
    formAction,
    undefined,
  );
  const [open, setOpen] = useState(false);
  const isOverdue = daysUntil < 0;
  const isWarn = !isOverdue && daysUntil <= warnDays;
  const accentColor = isOverdue ? "#a8362f" : isWarn ? "#7a5a17" : "var(--shell-accent)";
  const accentBg = isOverdue ? "#fdecea" : isWarn ? "#fbf3e0" : "#eef0fb";

  return (
    <article
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-center gap-3 px-4 py-3">
        <span
          aria-hidden
          className="inline-flex h-7 w-7 items-center justify-center rounded-md"
          style={{ background: accentBg, color: accentColor }}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {title}
          </div>
          <div
            className="text-[11px] uppercase tracking-[0.08em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {subtitle}
          </div>
        </div>
        <div className="text-right">
          <div
            className="font-mono text-xs tabular-nums"
            style={{ color: accentColor }}
          >
            {dueAt}
          </div>
          <div
            className="text-[10px] uppercase tracking-[0.06em]"
            style={{ color: accentColor }}
          >
            {isOverdue ? `+${Math.abs(daysUntil)}d overdue` : `in ${daysUntil}d`}
          </div>
        </div>
      </header>
      {open ? (
        <form
          action={action}
          className="border-t px-4 py-3"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <input type="hidden" name="planId" value={planId} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Completed on" htmlFor={`completedAt-${planId}-${title}`}>
              <input
                id={`completedAt-${planId}-${title}`}
                name="completedAt"
                type="date"
                required
                defaultValue={todayIso}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            {showCadence ? (
              <Field
                label="Next cadence (years)"
                htmlFor={`cadenceYears-${planId}`}
                hint="§104.35(d) — district convention is 3."
              >
                <input
                  id={`cadenceYears-${planId}`}
                  name="cadenceYears"
                  type="number"
                  min={1}
                  max={5}
                  defaultValue={3}
                  required
                  className={inputClass}
                  style={inputStyle}
                />
              </Field>
            ) : null}
          </div>
          <div className="mt-3">
            <Field
              label="Notes"
              htmlFor={`notes-${planId}-${title}`}
              hint="Optional. What changed, or why no changes were warranted."
            >
              <textarea
                id={`notes-${planId}-${title}`}
                name="notes"
                rows={2}
                maxLength={2000}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <FormFeedback state={state} pending={pending} />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border bg-white px-3 py-1.5 text-xs"
                style={{
                  borderColor: "var(--shell-hairline)",
                  color: "var(--shell-muted)",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                style={{ background: "var(--shell-accent)" }}
              >
                {pending ? "Recording…" : submitLabel}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div
          className="flex items-center justify-end gap-2 border-t px-4 py-2"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {state?.ok ? (
            <SavedIndicator label="Recorded — clock advanced." />
          ) : null}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-md px-3 py-1.5 text-xs font-medium"
            style={{
              background: accentBg,
              color: accentColor,
            }}
          >
            {submitLabel}
          </button>
        </div>
      )}
    </article>
  );
}

function daysUntil(date: string | null, today: Date): number | null {
  if (!date) return null;
  return Math.round(
    (new Date(date).getTime() - today.getTime()) / MS_PER_DAY,
  );
}

const inputClass = "w-full rounded-md border bg-white px-3 py-1.5 text-sm";
const inputStyle = {
  borderColor: "var(--shell-hairline)",
  color: "var(--shell-ink)",
} as const;

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-1">
      <span
        className="text-[11px] font-medium uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </span>
      {children}
      {hint ? (
        <span className="text-[11px]" style={{ color: "var(--shell-muted)" }}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function FormFeedback({
  state,
  pending,
}: {
  state: CompletionState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Recording…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator label="Recorded." />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
