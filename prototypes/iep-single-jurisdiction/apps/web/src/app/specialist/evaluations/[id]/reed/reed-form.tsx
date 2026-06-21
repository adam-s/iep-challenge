"use client";

import {
  REED_AREAS,
  REED_AREA_LABEL,
  REED_DECISION_LABEL,
  REED_DECISIONS,
  type ReedArea,
  type ReedAreasMetadata,
} from "@iep/domain/evaluations";
import { actAttrs, SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import { saveReedAction, type ReedActionState } from "./actions";

export interface ReedDefaults {
  conductedAt: string | null;
  parentInformedAt: string | null;
  rationale: string | null;
  attendeesText: string;
  areas: ReedAreasMetadata | null;
}

interface ReedFormProps {
  evaluationId: string;
  defaults: ReedDefaults;
}

export function ReedForm({ evaluationId, defaults }: ReedFormProps) {
  const bound = saveReedAction.bind(null, evaluationId);
  const [state, formAction, pending] = useActionState<ReedActionState, FormData>(
    bound,
    undefined,
  );

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field
          label="Conducted on"
          htmlFor="conductedAt"
          hint="When the team did this review."
        >
          <input
            id="conductedAt"
            name="conductedAt"
            type="date"
            required
            defaultValue={defaults.conductedAt ?? ""}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
        <Field
          label="Parent informed of right to request"
          htmlFor="parentInformedAt"
          hint="Optional. The date the parent was told they can request additional data."
        >
          <input
            id="parentInformedAt"
            name="parentInformedAt"
            type="date"
            defaultValue={defaults.parentInformedAt ?? ""}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <div className="mt-4">
        <Field
          label="Attendees"
          htmlFor="attendeesRaw"
          hint="One per line. Format: Name, Role (role optional). e.g. Casey Manager, Case manager"
        >
          <textarea
            id="attendeesRaw"
            name="attendeesRaw"
            rows={4}
            defaultValue={defaults.attendeesText}
            className={inputClass}
            style={inputStyle}
            placeholder={"Casey Manager, Case manager\nGrant Lovelace, Parent"}
          />
        </Field>
      </div>

      <div className="mt-4">
        <Field
          label="Rationale (optional)"
          htmlFor="rationale"
          hint="Up to 4000 characters. The team's overall reasoning for these decisions."
        >
          <textarea
            id="rationale"
            name="rationale"
            rows={3}
            maxLength={4000}
            defaultValue={defaults.rationale ?? ""}
            className={inputClass}
            style={inputStyle}
          />
        </Field>
      </div>

      <fieldset className="mt-6">
        <legend
          className="mb-2 text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-muted)" }}
        >
          §300.305 area decisions — record the team&rsquo;s call on each
          relevant area
        </legend>
        <p
          className="mb-3 text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          At least one area decision is required (OBL-006). Areas left blank
          are dropped — they weren&rsquo;t reviewed.
        </p>
        <ul
          className="divide-y rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {REED_AREAS.map((area) => (
            <AreaRow
              key={area}
              area={area}
              defaults={defaults.areas?.[area] ?? null}
            />
          ))}
        </ul>
      </fieldset>

      <div className="mt-6 flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          {...actAttrs("evaluation.record-reed", { subjectId: evaluationId })}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Save REED"}
        </button>
      </div>
    </form>
  );
}

function AreaRow({
  area,
  defaults,
}: {
  area: ReedArea;
  defaults: { decision: string; rationale?: string } | null;
}) {
  return (
    <li className="px-4 py-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1.4fr_2fr] md:items-center">
        <span
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {REED_AREA_LABEL[area]}
        </span>
        <select
          name={`area_${area}_decision`}
          defaultValue={defaults?.decision ?? ""}
          className={inputClass}
          style={inputStyle}
        >
          <option value="">— Not reviewed —</option>
          {REED_DECISIONS.map((d) => (
            <option key={d} value={d}>
              {REED_DECISION_LABEL[d]}
            </option>
          ))}
        </select>
        <input
          type="text"
          name={`area_${area}_rationale`}
          maxLength={500}
          defaultValue={defaults?.rationale ?? ""}
          placeholder="Notes for this area (optional)"
          className={inputClass}
          style={inputStyle}
        />
      </div>
    </li>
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
  state: ReedActionState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving REED…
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
