"use client";

import { useActionState } from "react";
import {
  consensusReachedAction,
  type ConsensusActionState,
} from "./actions";

interface ConsensusCardProps {
  iepVersionId: string;
  meetingId: string;
  /** When true, all four baseline required roles have an attended
   * participant. The card still renders if false (the team can still
   * declare consensus while excusing roles via excusal forms — that
   * surface lifts later), but the copy nudges toward attendance first. */
  quorumMet: boolean;
}

export function ConsensusCard({
  iepVersionId,
  meetingId,
  quorumMet,
}: ConsensusCardProps) {
  const bound = consensusReachedAction.bind(null, iepVersionId, meetingId);
  const [state, formAction, pending] = useActionState<ConsensusActionState>(
    bound,
    undefined,
  );

  return (
    <section
      className="mt-6 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        End of meeting
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 15, color: "var(--shell-ink)" }}
      >
        Did the team reach consensus on the plan?
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {quorumMet
          ? "Marking consensus moves the meeting to signatures. Each required participant signs their agreement posture next."
          : "Capture attendance first so the signature step has the right roster. Consensus can still be marked, but participants without attendance won't appear in the next step."}
      </p>

      <form action={formAction} className="mt-5 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Team reached consensus"}
        </button>
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            Couldn&rsquo;t save: {state.error}
          </span>
        ) : null}
      </form>
    </section>
  );
}
