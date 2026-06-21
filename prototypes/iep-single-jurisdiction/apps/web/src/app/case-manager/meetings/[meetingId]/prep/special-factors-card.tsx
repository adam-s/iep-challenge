"use client";

import { DisclosureCard, SavedIndicator } from "@iep/ui";
import { ListChecks } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import {
  recordSpecialFactorsAction,
  type SpecialFactorsActionState,
} from "./actions";

// OBL-045 / 19 TAC §89.1050(o) — six special factors must be considered
// before the meeting can be recorded. Each toggle records the team's
// determination (yes considered / no not present), persisted to
// meetings.special_factors_considered + the ARD snapshot context so the
// recordingGate sees fresh values at finalize.

interface SpecialFactorsCardProps {
  iepVersionId: string;
  meetingId: string;
  factors: { key: string; label: string; helper: string }[];
  initial: Record<string, boolean | undefined>;
}

export function SpecialFactorsCard({
  iepVersionId,
  meetingId,
  factors,
  initial,
}: SpecialFactorsCardProps) {
  const bound = recordSpecialFactorsAction.bind(
    null,
    iepVersionId,
    meetingId,
  );
  const [state, formAction, pending] = useActionState<
    SpecialFactorsActionState,
    FormData
  >(bound, undefined);

  const initialState = useMemo(() => {
    const seed: Record<string, boolean> = {};
    for (const f of factors) {
      seed[f.key] = initial[f.key] ?? false;
    }
    return seed;
  }, [factors, initial]);
  const [values, setValues] = useState<Record<string, boolean>>(initialState);

  // Count only factors the *team* has saved (present in `initial`), not
  // the local toggle defaults — claiming "recorded" before save would
  // mislead the next reader of the audit trail.
  const savedCount = factors.filter(
    (f) => typeof initial[f.key] === "boolean",
  ).length;
  const allRecorded = savedCount === factors.length;
  const factorsJson = useMemo(() => JSON.stringify(values), [values]);

  return (
    <section
      className="mt-6 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            <ListChecks size={11} strokeWidth={1.75} />
            Special factors
          </div>
          <h3
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 15, color: "var(--shell-ink)" }}
          >
            Did the team consider each special factor?
          </h3>
          <p
            className="mt-1 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Six factors must be considered at every plan meeting. The
            recording gate refuses finalize until all six are recorded.
            "Considered" means the team discussed and documented; not
            every factor needs a positive answer.
          </p>
        </div>
        <span
          className="rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
          style={{
            background: allRecorded ? "#eaf7f0" : "#fbf3e0",
            color: allRecorded ? "#1f6b3a" : "#7a5a17",
          }}
        >
          {savedCount}/{factors.length} recorded
        </span>
      </div>

      <div className="mt-4">
        <DisclosureCard
          audience="staff"
          headline="Six factors the team must consider"
          summary={
            <>
              When the IEP is developed, reviewed, or revised, the
              committee considers behavior, language, braille,
              communication, deaf/HoH communication, and assistive
              technology.
            </>
          }
          citation={{
            ref: "34 CFR §300.324(a)(2) · OBL-045",
            text: "The IEP Team must— (i) In the case of a child whose behavior impedes the child's learning or that of others, consider the use of positive behavioral interventions and supports, and other strategies, to address that behavior; (ii) In the case of a child with limited English proficiency, consider the language needs of the child as those needs relate to the child's IEP; (iii) In the case of a child who is blind or visually impaired, provide for instruction in Braille and the use of Braille unless the IEP Team determines, after an evaluation of the child's reading and writing skills, needs, and appropriate reading and writing media (including an evaluation of the child's future needs for instruction in Braille or the use of Braille), that instruction in Braille or the use of Braille is not appropriate for the child; (iv) Consider the communication needs of the child, and in the case of a child who is deaf or hard of hearing, consider the child's language and communication needs, opportunities for direct communications with peers and professional personnel in the child's language and communication mode, academic level, and full range of academic and nonacademic services; and (v) Consider whether the child needs assistive technology devices and services.",
          }}
        />
      </div>

      <form action={formAction} className="mt-4">
        <input type="hidden" name="iepVersionId" value={iepVersionId} />
        <input type="hidden" name="factors" value={factorsJson} />
        <ul
          className="divide-y rounded-md border"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {factors.map((f) => (
            <li key={f.key} className="flex items-start gap-4 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm font-medium"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {f.label}
                </div>
                <p
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {f.helper}
                </p>
              </div>
              <FactorToggle
                value={values[f.key] ?? false}
                onChange={(v) =>
                  setValues((prev) => ({ ...prev, [f.key]: v }))
                }
                name={`factor_${f.key}`}
              />
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center justify-between gap-3">
          <FormFeedback state={state} pending={pending} />
          <button
            type="submit"
            disabled={pending}
            className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            style={{ background: "var(--shell-accent)" }}
          >
            {pending ? "Saving…" : "Save consideration"}
          </button>
        </div>
      </form>
    </section>
  );
}

function FactorToggle({
  value,
  onChange,
  name,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  name: string;
}) {
  return (
    <fieldset className="flex shrink-0 items-center gap-1.5">
      <legend className="sr-only">Considered?</legend>
      <ToggleOption
        name={name}
        label="Yes"
        active={value === true}
        onClick={() => onChange(true)}
      />
      <ToggleOption
        name={name}
        label="No"
        active={value === false}
        onClick={() => onChange(false)}
      />
    </fieldset>
  );
}

function ToggleOption({
  name,
  label,
  active,
  onClick,
}: {
  name: string;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-name={name}
      className="rounded-md border px-2.5 py-1 text-xs font-medium"
      style={{
        borderColor: active
          ? "rgba(94,106,210,0.4)"
          : "var(--shell-hairline)",
        background: active ? "#eef0fb" : "#ffffff",
        color: active ? "var(--shell-accent)" : "var(--shell-muted)",
      }}
    >
      {label}
    </button>
  );
}

function FormFeedback({
  state,
  pending,
}: {
  state: SpecialFactorsActionState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
