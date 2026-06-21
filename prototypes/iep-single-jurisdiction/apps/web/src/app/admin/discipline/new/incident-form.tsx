"use client";

import { actAttrs, SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  logIncidentAction,
  type LogIncidentState,
} from "./actions";

interface StudentOption {
  id: string;
  displayName: string;
  grade: string | null;
}

interface IncidentFormProps {
  students: StudentOption[];
  defaultIncidentDate: string;
}

const REASONS: { value: string; label: string }[] = [
  { value: "behavioral_infraction", label: "Behavioral infraction" },
  { value: "code_of_conduct_violation", label: "Code of conduct violation" },
  { value: "weapons", label: "Weapons (special circumstance)" },
  { value: "drugs", label: "Controlled substance (special circumstance)" },
  {
    value: "serious_bodily_injury",
    label: "Serious bodily injury (special circumstance)",
  },
  { value: "threat", label: "Threat" },
  { value: "other", label: "Other" },
];

export function IncidentForm({
  students,
  defaultIncidentDate,
}: IncidentFormProps) {
  const [state, formAction, pending] = useActionState<
    LogIncidentState,
    FormData
  >(logIncidentAction, undefined);

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Student" htmlFor="studentId">
          <select
            id="studentId"
            name="studentId"
            required
            defaultValue=""
            className={inputClass}
            style={inputStyle}
          >
            <option value="" disabled>
              — Select a student —
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.displayName}
                {s.grade ? ` · Grade ${s.grade}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Incident date"
          htmlFor="incidentDate"
          hint="When the conduct occurred."
        >
          <input
            id="incidentDate"
            name="incidentDate"
            type="date"
            required
            defaultValue={defaultIncidentDate}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field
          label="Removal duration (school days)"
          htmlFor="durationSchoolDays"
          hint="1–45. Days the student was out of placement."
        >
          <input
            id="durationSchoolDays"
            name="durationSchoolDays"
            type="number"
            min={1}
            max={45}
            required
            className={inputClass}
            style={inputStyle}
          />
        </Field>
        <Field label="Reason" htmlFor="reason">
          <select
            id="reason"
            name="reason"
            required
            defaultValue=""
            className={inputClass}
            style={inputStyle}
          >
            <option value="" disabled>
              — Select a reason —
            </option>
            {REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="mt-4">
        <Field
          label="What happened"
          htmlFor="reasonDescription"
          hint="A short factual narrative — what occurred, when, who was involved. Up to 2000 characters."
        >
          <textarea
            id="reasonDescription"
            name="reasonDescription"
            rows={4}
            maxLength={2000}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <fieldset className="mt-5">
        <legend
          className="mb-2 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Pattern flags (used by the manifestation determination)
        </legend>
        <div className="space-y-2 text-sm">
          <label className="flex items-start gap-2" style={{ color: "var(--shell-ink)" }}>
            <input
              type="checkbox"
              name="similarBehaviorFlag"
              value="true"
              className="mt-0.5"
            />
            <span>
              Similar behavior to a previous incident this school year.
            </span>
          </label>
          <label className="flex items-start gap-2" style={{ color: "var(--shell-ink)" }}>
            <input
              type="checkbox"
              name="similarCircumstancesFlag"
              value="true"
              className="mt-0.5"
            />
            <span>
              Similar circumstances (same setting, time of day, peers, trigger).
            </span>
          </label>
        </div>
      </fieldset>

      <div className="mt-6 flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          {...actAttrs("discipline.record-removal")}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Record incident"}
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
  state: LogIncidentState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving incident…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) return <SavedIndicator />;
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      Couldn’t save: {state.error}
    </span>
  );
}
