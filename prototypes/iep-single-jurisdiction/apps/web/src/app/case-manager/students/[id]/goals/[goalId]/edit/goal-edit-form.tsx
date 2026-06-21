"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState, useState } from "react";
import { SmartRubric } from "../../_components/smart-rubric";
import { updateGoalAction, type UpdateGoalState } from "./actions";

export interface GoalDefaults {
  goalId: string;
  expectedUpdatedAt: string;
  domain: string;
  statement: string;
  baseline: string | null;
  target: string | null;
  measurementMethod: string | null;
  reportingCadence: string | null;
  ownerId: string | null;
  timeframe: string | null;
  conditions: string | null;
  behavior: string | null;
  criterion: string | null;
}

interface GoalEditFormProps {
  studentId: string;
  defaults: GoalDefaults;
  caseManagerOptions: { id: string; displayName: string }[];
}

export function GoalEditForm({
  studentId,
  defaults,
  caseManagerOptions,
}: GoalEditFormProps) {
  const bound = updateGoalAction.bind(null, studentId);
  const [state, formAction, pending] = useActionState<
    UpdateGoalState,
    FormData
  >(bound, undefined);

  // Controlled state seeded from defaults — feeds the live SMART
  // rubric on the right. Form submit stays native via `name=`, so the
  // server action contract / validators / schema are untouched.
  const [statement, setStatement] = useState(defaults.statement);
  const [baseline, setBaseline] = useState(defaults.baseline ?? "");
  const [target, setTarget] = useState(defaults.target ?? "");
  const [measurementMethod, setMeasurementMethod] = useState(
    defaults.measurementMethod ?? "",
  );
  const [reportingCadence, setReportingCadence] = useState(
    defaults.reportingCadence ?? "",
  );
  const [timeframe, setTimeframe] = useState(defaults.timeframe ?? "");
  const [conditions, setConditions] = useState(defaults.conditions ?? "");
  const [behavior, setBehavior] = useState(defaults.behavior ?? "");
  const [criterion, setCriterion] = useState(defaults.criterion ?? "");

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form
        action={formAction}
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <input type="hidden" name="goalId" value={defaults.goalId} />
        <input
          type="hidden"
          name="expectedUpdatedAt"
          value={defaults.expectedUpdatedAt}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Domain" htmlFor="domain" hint="reading, math, social-emotional…">
            <input
              id="domain"
              name="domain"
              required
              maxLength={80}
              defaultValue={defaults.domain}
              className={inputClass}
              style={inputStyle}
            />
          </Field>
          <Field label="Owner" htmlFor="ownerId" hint="Person responsible for measurement">
            <select
              id="ownerId"
              name="ownerId"
              defaultValue={defaults.ownerId ?? ""}
              className={inputClass}
              style={inputStyle}
            >
              <option value="">— Unassigned —</option>
              {caseManagerOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.displayName}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Reporting cadence"
            htmlFor="reportingCadence"
            hint="weekly, biweekly, monthly…"
          >
            <input
              id="reportingCadence"
              name="reportingCadence"
              maxLength={200}
              value={reportingCadence}
              onChange={(e) => setReportingCadence(e.target.value)}
              className={inputClass}
              style={inputStyle}
            />
          </Field>
        </div>

        <div className="mt-4">
          <Field
            label="Goal statement"
            htmlFor="statement"
            hint="The headline. Plain language, observable."
          >
            <textarea
              id="statement"
              name="statement"
              required
              rows={2}
              maxLength={2000}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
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
            Where the student is, where they&rsquo;re going
          </legend>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Baseline" htmlFor="baseline" hint="Current performance.">
              <textarea
                id="baseline"
                name="baseline"
                rows={2}
                maxLength={1000}
                value={baseline}
                onChange={(e) => setBaseline(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field label="Target" htmlFor="target" hint="What success looks like.">
              <textarea
                id="target"
                name="target"
                rows={2}
                maxLength={1000}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field
              label="Measurement method"
              htmlFor="measurementMethod"
              hint="CBM probe, observation, work sample…"
            >
              <input
                id="measurementMethod"
                name="measurementMethod"
                maxLength={1000}
                value={measurementMethod}
                onChange={(e) => setMeasurementMethod(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend
            className="mb-2 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Narrative — by timeframe, given conditions, the student will…
          </legend>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Timeframe" htmlFor="timeframe" hint="By when?">
              <input
                id="timeframe"
                name="timeframe"
                maxLength={500}
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field label="Conditions" htmlFor="conditions" hint="In what context?">
              <input
                id="conditions"
                name="conditions"
                maxLength={500}
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field label="Behavior" htmlFor="behavior" hint="What will the student do?">
              <input
                id="behavior"
                name="behavior"
                maxLength={500}
                value={behavior}
                onChange={(e) => setBehavior(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field label="Criterion" htmlFor="criterion" hint="How well, how often?">
              <input
                id="criterion"
                name="criterion"
                maxLength={500}
                value={criterion}
                onChange={(e) => setCriterion(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
          </div>
        </fieldset>

        <div className="mt-6 flex items-center justify-between gap-3">
          <FormFeedback state={state} pending={pending} />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            style={{ background: "var(--shell-accent)" }}
          >
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>

      <SmartRubric
        input={{
          statement,
          baseline,
          target,
          measurementMethod,
          reportingCadence,
          timeframe,
          conditions,
          behavior,
          criterion,
        }}
      />
    </div>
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
  state: UpdateGoalState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving goal…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      Couldn&rsquo;t save: {state.error}
    </span>
  );
}
