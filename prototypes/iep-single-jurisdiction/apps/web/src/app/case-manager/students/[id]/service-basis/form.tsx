"use client";

import {
  type ProhibitedBasisKey,
  type ServiceBasisAttestationState,
} from "@iep/domain/service-basis";
import { SavedIndicator } from "@iep/ui";
import { useActionState, useMemo, useState } from "react";
import {
  type ServiceBasisActionState,
  upsertServiceBasisAction,
} from "./actions";

interface BasisDescriptor {
  key: ProhibitedBasisKey;
  label: string;
  helper: string;
}

interface ServiceBasisFormProps {
  iepId: string;
  studentId: string;
  bases: BasisDescriptor[];
  initial: ServiceBasisAttestationState | null;
}

export function ServiceBasisForm({
  iepId,
  studentId,
  bases,
  initial,
}: ServiceBasisFormProps) {
  const bound = upsertServiceBasisAction.bind(null, iepId, studentId);
  const [state, formAction, pending] = useActionState<
    ServiceBasisActionState,
    FormData
  >(bound, undefined);

  const initialRationale = initial?.individualizationRationale ?? "";
  const initialAck = useMemo(() => {
    const seed: Record<ProhibitedBasisKey, boolean> = {} as Record<
      ProhibitedBasisKey,
      boolean
    >;
    for (const b of bases) {
      seed[b.key] = initial?.prohibitedBasisAcknowledged?.[b.key] === true;
    }
    return seed;
  }, [bases, initial]);

  const [rationale, setRationale] = useState(initialRationale);
  const [ack, setAck] = useState<Record<ProhibitedBasisKey, boolean>>(initialAck);

  const payloadJson = useMemo(() => {
    const payload: Partial<ServiceBasisAttestationState> = {
      individualizationRationale: rationale.trim() || undefined,
      prohibitedBasisAcknowledged: {},
    };
    for (const b of bases) {
      if (ack[b.key]) payload.prohibitedBasisAcknowledged![b.key] = true;
    }
    return JSON.stringify(payload);
  }, [bases, rationale, ack]);

  return (
    <form action={formAction} className="mt-6 space-y-5">
      <input type="hidden" name="iepId" value={iepId} />
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="payloadJson" value={payloadJson} />

      <section
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          Step 1 · Individualization rationale
        </div>
        <h3
          className="mt-2 font-semibold tracking-tight"
          style={{ fontSize: 14, color: "var(--shell-ink)" }}
        >
          What about <em>this</em> student drove the service decisions?
        </h3>
        <p
          className="mt-1 max-w-prose text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          Reference PLAAFP data, evaluation findings, and progress evidence
          — not category, schedule, or staffing. The rationale anchors
          every service line in the IEP.
        </p>
        <textarea
          name="individualizationRationale"
          rows={5}
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          className="mt-3 w-full rounded-md border bg-white px-3 py-2 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
          placeholder="e.g., reading-comprehension data from the FIE indicates a need for…"
        />
      </section>

      <section
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: "var(--shell-accent)" }}
        >
          Step 2 · Prohibited bases
        </div>
        <h3
          className="mt-2 font-semibold tracking-tight"
          style={{ fontSize: 14, color: "var(--shell-ink)" }}
        >
          The team affirms <em>none</em> of these drove the decisions.
        </h3>
        <p
          className="mt-1 max-w-prose text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          Each item below is a basis the ARD committee may not rely on.
          Check each to record the team's affirmation. Unchecked items
          signal an unfinished attestation.
        </p>
        <ul className="mt-3 divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
          {bases.map((b) => (
            <li key={b.key} className="flex items-start gap-3 py-3">
              <input
                id={`ack_${b.key}`}
                name={`ack_${b.key}`}
                type="checkbox"
                checked={ack[b.key] ?? false}
                onChange={(e) =>
                  setAck((prev) => ({ ...prev, [b.key]: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 cursor-pointer"
                style={{ accentColor: "var(--shell-accent)" }}
              />
              <label htmlFor={`ack_${b.key}`} className="min-w-0 flex-1 cursor-pointer">
                <div
                  className="text-sm font-medium"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {b.label}
                </div>
                <p
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {b.helper}
                </p>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Record attestation"}
        </button>
      </div>
    </form>
  );
}

function FormFeedback({
  state,
  pending,
}: {
  state: ServiceBasisActionState;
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
    return (
      <SavedIndicator label={`Recorded ${state.savedAt.slice(11, 16)}Z.`} />
    );
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
