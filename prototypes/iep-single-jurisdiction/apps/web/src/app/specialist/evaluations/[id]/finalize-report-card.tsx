"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  finalizeReportAction,
  type FinalizeReportActionState,
} from "./actions";

interface FinalizeReportCardProps {
  evaluationId: string;
  hasReed: boolean;
  hasReportDueAt: boolean;
}

export function FinalizeReportCard({
  evaluationId,
  hasReed,
  hasReportDueAt,
}: FinalizeReportCardProps) {
  const bound = finalizeReportAction.bind(null, evaluationId);
  const [state, formAction, pending] =
    useActionState<FinalizeReportActionState>(bound, undefined);

  if (state?.ok) {
    return (
      <SavedIndicator variant="banner" label="Report finalized.">
        The eligibility step opens next.
      </SavedIndicator>
    );
  }

  const ready = hasReed && hasReportDueAt;
  const missing: string[] = [];
  if (!hasReportDueAt) missing.push("a report due date");
  if (!hasReed) missing.push("a REED with at least one area decision");

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Next step
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 15, color: "var(--shell-ink)" }}
      >
        Finalize the evaluation report
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {ready
          ? "The team has reviewed the draft. Finalizing locks the report so the ARD committee can determine eligibility next."
          : `Before finalizing, capture ${missing.join(" and ")}. The REED link is in the assessments header above.`}
      </p>

      <div className="mt-5 flex items-center justify-between gap-3">
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            Couldn&rsquo;t save: {state.error}
          </span>
        ) : pending ? (
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Saving…
          </span>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={pending || !ready}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Finalize report"}
        </button>
      </div>
    </form>
  );
}
