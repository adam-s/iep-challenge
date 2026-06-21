"use client";

import {
  AMENDMENT_FIELD_KINDS,
  type AmendmentFieldKind,
  fieldKindLabel,
  isGreenZone,
  pwnScopeFor,
  validateAmendmentScope,
} from "@iep/domain/ard";
import { actAttrs } from "@iep/ui";
import { useActionState, useMemo, useState } from "react";
import {
  recordAmendmentAction,
  type RecordAmendmentState,
} from "./actions";

interface AmendmentFormProps {
  studentId: string;
  iepVersionId: string;
}

export function AmendmentForm({ studentId, iepVersionId }: AmendmentFormProps) {
  const bound = recordAmendmentAction.bind(null, studentId, iepVersionId);
  const [state, formAction, pending] = useActionState<
    RecordAmendmentState,
    FormData
  >(bound, undefined);

  const [fieldKind, setFieldKind] = useState<AmendmentFieldKind>(
    "service_location",
  );
  const [description, setDescription] = useState("");

  const scope = useMemo(
    () => validateAmendmentScope({ iepVersionId, fieldKind, description }),
    [iepVersionId, fieldKind, description],
  );
  const green = isGreenZone(fieldKind);
  const pwnScope = pwnScopeFor(fieldKind);

  return (
    <form action={formAction} className="space-y-6">
      <fieldset
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <legend
          className="px-2 text-[11px] font-medium uppercase tracking-[0.08em]"
          style={{ color: "var(--shell-accent)" }}
        >
          Which field is changing?
        </legend>
        <p
          className="mt-1 text-sm"
          style={{ color: "var(--shell-muted)" }}
        >
          Pick the closest match. Red-zone fields require a full ARD and
          will be refused by the server even if the form is bypassed.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {AMENDMENT_FIELD_KINDS.map((kind) => {
            const selected = kind === fieldKind;
            const kindGreen = isGreenZone(kind);
            return (
              <label
                key={kind}
                className="flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm"
                style={{
                  borderColor: selected
                    ? "var(--shell-ink)"
                    : "var(--shell-hairline)",
                  background: selected ? "#f6f7fb" : "white",
                }}
              >
                <input
                  type="radio"
                  name="fieldKind"
                  value={kind}
                  checked={selected}
                  onChange={() => setFieldKind(kind)}
                  className="mt-1"
                />
                <span className="flex-1">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-full"
                      style={{
                        background: kindGreen ? "#1f6b3a" : "#a8442b",
                      }}
                    />
                    <span style={{ color: "var(--shell-ink)" }}>
                      {fieldKindLabel(kind)}
                    </span>
                  </span>
                  <span
                    className="mt-0.5 block text-[11px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {kindGreen
                      ? "Amendable without a meeting"
                      : "Requires ARD"}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <legend
          className="px-2 text-[11px] font-medium uppercase tracking-[0.08em]"
          style={{ color: "var(--shell-accent)" }}
        >
          Describe the change
        </legend>
        <p
          className="mt-1 text-sm"
          style={{ color: "var(--shell-muted)" }}
        >
          What's changing and why? Becomes the team's recorded decisions
          and is summarized in the PWN draft on the next screen.
        </p>
        <textarea
          name="description"
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Move pull-out OT from Room 12 to Room 14 starting Monday — same minutes, same provider, scheduling-conflict fix."
          className="mt-3 w-full rounded-md border px-3 py-2 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
        />
        <p
          className="mt-2 text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {description.trim().length} characters · 20+ required.
        </p>
      </fieldset>

      <section
        className="rounded-lg border p-4"
        style={{
          borderColor: green
            ? "var(--shell-hairline)"
            : "rgba(168,68,43,0.32)",
          background: green ? "#f7faf8" : "#fbeeea",
        }}
      >
        <h2
          className="text-sm font-semibold"
          style={{ color: green ? "var(--shell-ink)" : "#7a2b18" }}
        >
          {green
            ? "Ready to record + draft PWN"
            : `${fieldKindLabel(fieldKind)} requires an ARD`}
        </h2>
        <ul
          className="mt-2 space-y-1 text-[12px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {scope.checks.map((c) => (
            <li key={c.label} className="flex items-start gap-2">
              <span
                aria-hidden
                className="mt-1 size-2 shrink-0 rounded-full"
                style={{ background: c.ok ? "#1f6b3a" : "#a8442b" }}
              />
              <span>
                <span style={{ color: "var(--shell-ink)" }}>{c.label}</span>
                {c.reason ? <span> — {c.reason}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        {green ? (
          <p
            className="mt-3 text-[12px]"
            style={{ color: "var(--shell-muted)" }}
          >
            On submit, you'll land on a fresh PWN with{" "}
            <span style={{ color: "var(--shell-ink)" }}>propose_change</span>{" "}
            ·{" "}
            <span style={{ color: "var(--shell-ink)" }}>{pwnScope}</span>{" "}
            pre-filled.
          </p>
        ) : null}
      </section>

      {state && !state.ok ? (
        <p
          className="rounded-md border px-3 py-2 text-[12px]"
          style={{
            borderColor: "rgba(168,68,43,0.32)",
            background: "#fbeeea",
            color: "#7a2b18",
          }}
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-3">
        <button
          type="submit"
          disabled={!scope.ok || pending}
          {...actAttrs("amendment.record", { subjectId: iepVersionId })}
          className="rounded-md px-4 py-2 text-sm font-medium"
          style={{
            background:
              !scope.ok || pending ? "#e5e7ee" : "var(--shell-ink)",
            color:
              !scope.ok || pending ? "var(--shell-muted)" : "white",
            cursor: !scope.ok || pending ? "not-allowed" : "pointer",
          }}
        >
          {pending ? "Recording…" : "Record amendment and draft PWN →"}
        </button>
      </div>
    </form>
  );
}
