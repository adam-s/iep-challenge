"use client";

import { actAttrs, SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  logBehaviorObservationAction,
  type LogObservationState,
} from "./actions";

interface StudentOption {
  id: string;
  givenName: string;
  familyName: string;
}

interface LogFormProps {
  students: StudentOption[];
  defaultOccurredAt: string;
}

// Client component because we need useActionState for inline ok/error
// feedback after submit. Server action does the work; this just renders
// the result.
export function LogForm({ students, defaultOccurredAt }: LogFormProps) {
  const [state, formAction, pending] = useActionState<
    LogObservationState,
    FormData
  >(logBehaviorObservationAction, undefined);

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Log a behavior observation
      </div>
      <p
        className="mt-1 mb-4 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Antecedent · behavior · consequence. Plus optional duration and
        intensity. Goes straight to the audit trail; can&rsquo;t be edited.
      </p>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Student" htmlFor="studentId">
          <select
            id="studentId"
            name="studentId"
            required
            defaultValue=""
            className="w-full rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <option value="" disabled>
              Pick a student
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.givenName} {s.familyName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Occurred at" htmlFor="occurredAt">
          <input
            id="occurredAt"
            name="occurredAt"
            type="datetime-local"
            required
            defaultValue={defaultOccurredAt}
            className="w-full rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          />
        </Field>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4">
        <Field label="Antecedent" htmlFor="antecedent" hint="What happened just before?">
          <textarea
            id="antecedent"
            name="antecedent"
            required
            minLength={3}
            rows={2}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          />
        </Field>
        <Field label="Behavior" htmlFor="behavior" hint="What did the student do?">
          <textarea
            id="behavior"
            name="behavior"
            required
            minLength={3}
            rows={2}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          />
        </Field>
        <Field label="Consequence" htmlFor="consequence" hint="What was the response?">
          <textarea
            id="consequence"
            name="consequence"
            required
            minLength={3}
            rows={2}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          />
        </Field>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Duration (seconds)" htmlFor="durationSeconds" hint="Optional">
          <input
            id="durationSeconds"
            name="durationSeconds"
            type="number"
            min={1}
            className="w-full rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          />
        </Field>
        <Field label="Intensity (1–5)" htmlFor="intensity" hint="Optional">
          <input
            id="intensity"
            name="intensity"
            type="number"
            min={1}
            max={5}
            className="w-full rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          />
        </Field>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          {...actAttrs("observation.log")}
          className="inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Log observation"}
        </button>
      </div>
    </form>
  );
}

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
    <label htmlFor={htmlFor} className="flex flex-col gap-1.5">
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
  state: LogObservationState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving observation…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator label="Observation logged." />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      Couldn&rsquo;t log: {state.error}
    </span>
  );
}
