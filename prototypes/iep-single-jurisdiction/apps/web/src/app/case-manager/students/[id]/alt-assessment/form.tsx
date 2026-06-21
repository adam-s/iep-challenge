"use client";

import {
  type AltAssessmentAreaEntry,
  type AltAssessmentContentAreaKey,
  type AltAssessmentParticipation,
  type AltAssessmentState,
  isAreaJustified,
} from "@iep/domain/alt-assessment";
import { SavedIndicator } from "@iep/ui";
import { useActionState, useMemo, useState } from "react";
import {
  type AltAssessmentActionState,
  upsertAltAssessmentAction,
} from "./actions";

interface AreaDescriptor {
  key: AltAssessmentContentAreaKey;
  label: string;
  stateAssessmentLabel: string;
}

interface AltAssessmentFormProps {
  iepId: string;
  studentId: string;
  areas: AreaDescriptor[];
  initial: AltAssessmentState | null;
}

type AreaFormState = Omit<AltAssessmentAreaEntry, "participation"> & {
  /** "unset" lets the team explicitly leave a content area undecided
   * rather than defaulting to general — the recorder needs to see the
   * absence so they don't ship an unintended choice. */
  participation: AltAssessmentParticipation | "unset";
};

function seedAreas(
  areas: AreaDescriptor[],
  initial: AltAssessmentState | null,
): Record<AltAssessmentContentAreaKey, AreaFormState> {
  const out = {} as Record<AltAssessmentContentAreaKey, AreaFormState>;
  for (const a of areas) {
    const existing = initial?.areas?.[a.key];
    out[a.key] = {
      participation: existing?.participation ?? "unset",
      reasonNotGeneral: existing?.reasonNotGeneral ?? "",
      reasonAlternateAppropriate: existing?.reasonAlternateAppropriate ?? "",
      elJointDocumentation: existing?.elJointDocumentation ?? "",
      accommodationsDetail: existing?.accommodationsDetail ?? "",
    };
  }
  return out;
}

export function AltAssessmentForm({
  iepId,
  studentId,
  areas,
  initial,
}: AltAssessmentFormProps) {
  const bound = upsertAltAssessmentAction.bind(null, iepId, studentId);
  const [state, formAction, pending] = useActionState<
    AltAssessmentActionState,
    FormData
  >(bound, undefined);

  const seeded = useMemo(() => seedAreas(areas, initial), [areas, initial]);
  const [values, setValues] =
    useState<Record<AltAssessmentContentAreaKey, AreaFormState>>(seeded);

  const payloadJson = useMemo(() => {
    const payload: AltAssessmentState = { areas: {} };
    for (const a of areas) {
      const entry = values[a.key];
      if (!entry || entry.participation === "unset") continue;
      const out: AltAssessmentAreaEntry = { participation: entry.participation };
      if (entry.participation === "alternate") {
        if (entry.reasonNotGeneral?.trim())
          out.reasonNotGeneral = entry.reasonNotGeneral.trim();
        if (entry.reasonAlternateAppropriate?.trim())
          out.reasonAlternateAppropriate = entry.reasonAlternateAppropriate.trim();
      }
      if (entry.elJointDocumentation?.trim())
        out.elJointDocumentation = entry.elJointDocumentation.trim();
      if (
        entry.participation !== "not_participating" &&
        entry.accommodationsDetail?.trim()
      ) {
        out.accommodationsDetail = entry.accommodationsDetail.trim();
      }
      payload.areas[a.key] = out;
    }
    return JSON.stringify(payload);
  }, [areas, values]);

  function patch(key: AltAssessmentContentAreaKey, change: Partial<AreaFormState>) {
    setValues((prev) => ({ ...prev, [key]: { ...prev[key], ...change } }));
  }

  return (
    <form action={formAction} className="mt-6">
      <input type="hidden" name="iepId" value={iepId} />
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="payloadJson" value={payloadJson} />
      <ul className="space-y-4">
        {areas.map((a) => (
          <li key={a.key}>
            <AreaCard
              area={a}
              entry={values[a.key]}
              onChange={(change) => patch(a.key, change)}
            />
          </li>
        ))}
      </ul>

      <div className="mt-5 flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Save assessment decisions"}
        </button>
      </div>
    </form>
  );
}

function AreaCard({
  area,
  entry,
  onChange,
}: {
  area: AreaDescriptor;
  entry: AreaFormState;
  onChange: (change: Partial<AreaFormState>) => void;
}) {
  const showJustification = entry.participation === "alternate";
  const justifiedTone = showJustification
    ? isAreaJustified({
        participation: "alternate",
        reasonNotGeneral: entry.reasonNotGeneral,
        reasonAlternateAppropriate: entry.reasonAlternateAppropriate,
      })
      ? "ok"
      : "warn"
    : "neutral";
  return (
    <section
      className="rounded-lg border bg-white p-4"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-baseline justify-between gap-3">
        <div>
          <div
            className="text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {area.label}
          </div>
          <div
            className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {area.stateAssessmentLabel}
          </div>
        </div>
        {showJustification ? (
          <StatusPill
            label={justifiedTone === "ok" ? "Justified" : "Justification missing"}
            tone={justifiedTone}
          />
        ) : (
          <StatusPill
            label={
              entry.participation === "unset"
                ? "Undecided"
                : entry.participation === "general"
                  ? "General"
                  : "Not participating"
            }
            tone={entry.participation === "unset" ? "neutral" : "ok"}
          />
        )}
      </header>

      <fieldset className="mt-3">
        <legend className="sr-only">Participation</legend>
        <div className="flex flex-wrap gap-2">
          {(["general", "alternate", "not_participating"] as const).map((p) => (
            <ParticipationOption
              key={p}
              name={`participation_${area.key}`}
              active={entry.participation === p}
              label={participationLabel(p)}
              onClick={() => onChange({ participation: p })}
            />
          ))}
        </div>
      </fieldset>

      {showJustification ? (
        <div className="mt-4 space-y-3 rounded-md border p-3" style={{
          borderColor: "rgba(94,106,210,0.32)",
          background: "#fafaff",
        }}>
          <FieldBlock
            label="(a) Why the student will not participate in the general assessment"
            citation="34 CFR §300.320(a)(6)(ii)(A)"
            name={`reasonNotGeneral_${area.key}`}
            value={entry.reasonNotGeneral ?? ""}
            onChange={(v) => onChange({ reasonNotGeneral: v })}
          />
          <FieldBlock
            label="(b) Why the alternate assessment is appropriate"
            citation="34 CFR §300.320(a)(6)(ii)(B)"
            name={`reasonAlternateAppropriate_${area.key}`}
            value={entry.reasonAlternateAppropriate ?? ""}
            onChange={(v) => onChange({ reasonAlternateAppropriate: v })}
          />
          <FieldBlock
            label="(c) For English learners — ARD/LPAC joint documentation"
            citation="ARD + LPAC joint decision (TEA IEP Development p. 26)"
            name={`elJointDocumentation_${area.key}`}
            value={entry.elJointDocumentation ?? ""}
            onChange={(v) => onChange({ elJointDocumentation: v })}
            optional
          />
        </div>
      ) : null}

      {entry.participation === "general" || entry.participation === "alternate" ? (
        <div className="mt-3">
          <FieldBlock
            label="Accommodations for this assessment"
            citation="OBL-034 / TEA Model Form Section IX"
            name={`accommodationsDetail_${area.key}`}
            value={entry.accommodationsDetail ?? ""}
            onChange={(v) => onChange({ accommodationsDetail: v })}
            optional
          />
        </div>
      ) : null}
    </section>
  );
}

function ParticipationOption({
  name,
  active,
  label,
  onClick,
}: {
  name: string;
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-name={name}
      className="rounded-md border px-3 py-1 text-xs font-medium"
      style={{
        borderColor: active ? "rgba(94,106,210,0.4)" : "var(--shell-hairline)",
        background: active ? "#eef0fb" : "#ffffff",
        color: active ? "var(--shell-accent)" : "var(--shell-muted)",
      }}
    >
      {label}
    </button>
  );
}

function FieldBlock({
  label,
  citation,
  name,
  value,
  onChange,
  optional,
}: {
  label: string;
  citation: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
}) {
  return (
    <div>
      <label
        className="block text-xs font-medium"
        style={{ color: "var(--shell-ink)" }}
        htmlFor={name}
      >
        {label}
        {optional ? (
          <span
            className="ml-2 text-[10px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            EL only
          </span>
        ) : null}
      </label>
      <div
        className="text-[10px] uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {citation}
      </div>
      <textarea
        id={name}
        name={name}
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      />
    </div>
  );
}

function StatusPill({ label, tone }: { label: string; tone: "ok" | "warn" | "neutral" }) {
  const palette = (() => {
    switch (tone) {
      case "ok":
        return { bg: "#eaf7f0", fg: "#1f6b3a" };
      case "warn":
        return { bg: "#fbf3e0", fg: "#7a5a17" };
      default:
        return { bg: "#f0f0f3", fg: "var(--shell-muted)" as string };
    }
  })();
  return (
    <span
      className="rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
      style={{ background: palette.bg, color: palette.fg }}
    >
      {label}
    </span>
  );
}

function participationLabel(p: AltAssessmentParticipation): string {
  switch (p) {
    case "general":
      return "General assessment";
    case "alternate":
      return "Alternate (STAAR Alt-2)";
    default:
      return "Not participating";
  }
}

function FormFeedback({
  state,
  pending,
}: {
  state: AltAssessmentActionState;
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
    return <SavedIndicator label={`Saved ${state.savedAt.slice(11, 16)}Z.`} />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
