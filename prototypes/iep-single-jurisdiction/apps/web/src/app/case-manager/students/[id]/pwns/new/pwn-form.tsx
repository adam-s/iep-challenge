"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import { draftPwnAction, type DraftPwnState } from "./actions";

interface PwnFormProps {
  studentId: string;
  defaultParentLanguage: string;
}

const TRIGGERS: { value: string; label: string; description: string }[] = [
  {
    value: "propose_initiate",
    label: "Propose to initiate",
    description: "Adding a new service, evaluation, or placement.",
  },
  {
    value: "propose_change",
    label: "Propose to change",
    description: "Modifying something already in the plan.",
  },
  {
    value: "refuse_initiate",
    label: "Refuse to initiate",
    description: "Declining to start a service the family requested.",
  },
  {
    value: "refuse_change",
    label: "Refuse to change",
    description: "Declining a change the family requested.",
  },
];

const SCOPES: { value: string; label: string }[] = [
  { value: "identification", label: "Identification" },
  { value: "evaluation", label: "Evaluation" },
  { value: "placement", label: "Placement" },
  { value: "fape_provision", label: "FAPE provision (services)" },
];

export function PwnForm({ studentId, defaultParentLanguage }: PwnFormProps) {
  const bound = draftPwnAction.bind(null, studentId);
  const [state, formAction, pending] = useActionState<DraftPwnState, FormData>(
    bound,
    undefined,
  );

  return (
    <form
      action={formAction}
      className="space-y-6"
    >
      <Section title="What this notice is about">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Trigger" htmlFor="triggerEvent">
            <select
              id="triggerEvent"
              name="triggerEvent"
              required
              defaultValue=""
              className={inputClass}
              style={inputStyle}
            >
              <option value="" disabled>
                — Select —
              </option>
              {TRIGGERS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Scope" htmlFor="triggerScope">
            <select
              id="triggerScope"
              name="triggerScope"
              required
              defaultValue=""
              className={inputClass}
              style={inputStyle}
            >
              <option value="" disabled>
                — Select —
              </option>
              {SCOPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Parent language"
            htmlFor="parentLanguage"
            hint="ISO code, e.g. en, es. Drives translation routing."
          >
            <input
              id="parentLanguage"
              name="parentLanguage"
              type="text"
              required
              minLength={2}
              maxLength={8}
              defaultValue={defaultParentLanguage}
              className={inputClass}
              style={inputStyle}
            />
          </Field>
        </div>
      </Section>

      <Section title="The seven §300.503(b) elements">
        <Field
          label="(1) Action description"
          htmlFor="actionDescription"
          hint="A plain-language description of the proposed or refused action."
        >
          <textarea
            id="actionDescription"
            name="actionDescription"
            required
            rows={3}
            maxLength={4000}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <Field
          label="(2) Rationale"
          htmlFor="rationale"
          hint="Why the team is proposing or refusing this action."
        >
          <textarea
            id="rationale"
            name="rationale"
            required
            rows={3}
            maxLength={4000}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <fieldset
          className="rounded-md border bg-white p-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <legend
            className="px-1 text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            (3) Evaluation basis — one entry
          </legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_2fr_1fr]">
            <input
              type="text"
              name="basisKind"
              placeholder="Kind (e.g. FIE, observation)"
              maxLength={120}
              className={inputClass}
              style={inputStyle}
            />
            <input
              type="text"
              name="basisReference"
              placeholder="Reference (e.g. FIE dated 2026-03-01)"
              maxLength={300}
              className={inputClass}
              style={inputStyle}
            />
            <input
              type="date"
              name="basisReviewedAt"
              className={inputClass}
              style={inputStyle}
            />
          </div>
          <p className="mt-2 text-[11px]" style={{ color: "var(--shell-muted)" }}>
            Multi-row support lifts when a real case needs it.
          </p>
        </fieldset>

        <Field
          label="(4) Procedural safeguards statement"
          htmlFor="proceduralSafeguardsStatement"
          hint="Cite the safeguards packet shared with the parent and the date provided."
        >
          <textarea
            id="proceduralSafeguardsStatement"
            name="proceduralSafeguardsStatement"
            required
            rows={3}
            maxLength={4000}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <Field
          label="(5) Parent assistance sources"
          htmlFor="parentAssistanceSources"
          hint="Where the family can get help understanding this notice — TEA Parent Coordinator, PEN, district contact."
        >
          <textarea
            id="parentAssistanceSources"
            name="parentAssistanceSources"
            required
            rows={2}
            maxLength={2000}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <fieldset
          className="rounded-md border bg-white p-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <legend
            className="px-1 text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            (6) Options considered — one entry
          </legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              type="text"
              name="optionLabel"
              placeholder="Option label"
              maxLength={200}
              className={inputClass}
              style={inputStyle}
            />
            <input
              type="text"
              name="optionRejected"
              placeholder="Reason rejected"
              maxLength={500}
              className={inputClass}
              style={inputStyle}
            />
          </div>
        </fieldset>

        <Field
          label="(7) Other relevant factors"
          htmlFor="otherRelevantFactors"
          hint="Anything else the parent should know — context the §300.503(b) framework doesn't already cover."
        >
          <textarea
            id="otherRelevantFactors"
            name="otherRelevantFactors"
            required
            rows={3}
            maxLength={4000}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </Section>

      <div className="flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Save draft"}
        </button>
      </div>
    </form>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <h3
        className="mb-4 font-semibold tracking-tight"
        style={{ fontSize: 15, color: "var(--shell-ink)" }}
      >
        {title}
      </h3>
      <div className="space-y-4">{children}</div>
    </section>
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
  state: DraftPwnState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving PWN…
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
