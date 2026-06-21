"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  finalizeMeetingAction,
  type FinalizeActionState,
} from "./actions";

// adjourned_recording finalize CTA — gated on the recordingGate.
// Surfaces what the gate would block on so Casey doesn't click a
// disabled button and have to guess what's missing.

interface FinalizeCardProps {
  iepVersionId: string;
  meetingId: string;
  gate: { ok: true } | { ok: false; reason: string };
}

export function FinalizeCard({
  iepVersionId,
  meetingId,
  gate,
}: FinalizeCardProps) {
  const bound = finalizeMeetingAction.bind(null, iepVersionId, meetingId);
  const [state, formAction, pending] = useActionState<FinalizeActionState>(
    bound,
    undefined,
  );

  if (state?.ok) {
    return (
      <SavedIndicator
        variant="banner"
        label="Meeting finalized."
        className="mt-6"
      >
        The plan is now the active version of record.
      </SavedIndicator>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-6 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Next step · Finalize the meeting
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 16, color: "var(--shell-ink)" }}
      >
        Finalize the meeting
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        The recording gate runs every required-role signature + the six
        special factors. When all checks pass, finalize locks the plan
        as the active version of record.
      </p>

      <div className="mt-4 flex items-center justify-between gap-3">
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            {state.error}
          </span>
        ) : !gate.ok ? (
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ background: "#fbf3e0", color: "#7a5a17" }}
          >
            Gate blocks: {gate.reason}
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ background: "#eaf7f0", color: "#1f6b3a" }}
          >
            ✓ Recording gate clear
          </span>
        )}
        <button
          type="submit"
          disabled={pending || !gate.ok}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Finalizing…" : "Finalize"}
        </button>
      </div>
    </form>
  );
}
