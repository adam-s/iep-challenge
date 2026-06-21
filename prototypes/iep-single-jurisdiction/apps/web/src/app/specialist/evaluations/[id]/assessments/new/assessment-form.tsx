"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  addAssessmentAction,
  type AddAssessmentState,
} from "./actions";

const KINDS = [
  ["psychological", "Psychological"],
  ["academic", "Academic"],
  ["speech_language", "Speech & language"],
  ["occupational_therapy", "Occupational therapy"],
  ["physical_therapy", "Physical therapy"],
  ["behavioral", "Behavioral"],
  ["medical", "Medical"],
  ["vision", "Vision"],
  ["hearing", "Hearing"],
  ["adaptive_behavior", "Adaptive behavior"],
  ["transition", "Transition"],
  ["other", "Other"],
] as const;

export function AssessmentForm({
  evaluationId,
  defaultConductedAt,
}: {
  evaluationId: string;
  defaultConductedAt: string;
}) {
  const bound = addAssessmentAction.bind(null, evaluationId);
  const [state, formAction, pending] = useActionState<
    AddAssessmentState,
    FormData
  >(bound, undefined);

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <input type="hidden" name="evaluationId" value={evaluationId} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Kind" htmlFor="kind">
          <select
            id="kind"
            name="kind"
            required
            defaultValue=""
            className={inputClass}
            style={inputStyle}
          >
            <option value="" disabled>
              Pick a kind
            </option>
            {KINDS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Conducted on" htmlFor="conductedAt">
          <input
            id="conductedAt"
            name="conductedAt"
            type="date"
            required
            defaultValue={defaultConductedAt}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <div className="mt-4">
        <Field
          label="Instrument"
          htmlFor="instrument"
          hint="WISC-V, KTEA-3, CELF-5, ADOS-2 — the specific tool you used."
        >
          <input
            id="instrument"
            name="instrument"
            required
            maxLength={200}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Add assessment"}
        </button>
      </div>
    </form>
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
  state: AddAssessmentState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving assessment…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator label="Assessment added." />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      Couldn&rsquo;t save: {state.error}
    </span>
  );
}
