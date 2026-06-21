"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import {
  draftReportAction,
  type DraftReportActionState,
} from "./actions";

interface DraftReportCardProps {
  evaluationId: string;
  hasAssessment: boolean;
}

export function DraftReportCard({
  evaluationId,
  hasAssessment,
}: DraftReportCardProps) {
  const bound = draftReportAction.bind(null, evaluationId);
  const [state, formAction, pending] = useActionState<DraftReportActionState>(
    bound,
    undefined,
  );

  if (state?.ok) {
    return (
      <SavedIndicator variant="banner" label="Moved to draft.">
        The report is now in the team&rsquo;s queue for review before
        finalizing.
      </SavedIndicator>
    );
  }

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
        Move the evaluation to a draft report
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {hasAssessment
          ? "Enough assessment data is in. Drafting the report locks the assessment list and surfaces the OBL-006 REED + finalize step next."
          : "Record at least one completed assessment before drafting the report. The button unlocks once data is on file."}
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
          disabled={pending || !hasAssessment}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Move to draft"}
        </button>
      </div>
    </form>
  );
}
