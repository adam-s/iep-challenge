"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState } from "react";
import { finalizeReportAction, type ProgressActionState } from "./actions";

export function FinalizePanel({
  studentId,
  iepVersionId,
  reportId,
  covered,
  total,
  isFinalized,
}: {
  studentId: string;
  iepVersionId: string;
  reportId: string;
  covered: number;
  total: number;
  isFinalized: boolean;
}) {
  const bound = finalizeReportAction.bind(
    null,
    studentId,
    iepVersionId,
    reportId,
  );
  const [state, formAction, pending] = useActionState<
    ProgressActionState,
    FormData
  >(bound, undefined);

  if (isFinalized) {
    return (
      <section
        className="mt-8 rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <SavedIndicator label="Finalized" />
        <p
          className="mt-2 text-sm leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          This report is locked. To revise, the team creates a new
          report for the next reporting window.
        </p>
      </section>
    );
  }

  const ready = covered === total && total > 0;

  return (
    <section
      className="mt-8 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <h2
        className="font-semibold tracking-tight"
        style={{ fontSize: 16, color: "var(--shell-ink)" }}
      >
        Finalize this report
      </h2>
      <p
        className="mt-1 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        Finalizing locks the per-goal entries and the narrative; the
        report becomes the family's record for this window. Optionally
        mark as delivered if the family already has a copy.
      </p>
      <p
        className="mt-3 text-xs"
        style={{
          color: ready ? "var(--shell-muted)" : "#7a5a17",
        }}
      >
        {ready
          ? `All ${total} goals covered — ready to finalize.`
          : `${covered}/${total} goals covered — finish each entry first.`}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <form action={formAction} className="contents">
          <input type="hidden" name="deliver" value="false" />
          <button
            type="submit"
            disabled={!ready || pending}
            className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            style={{ background: "var(--shell-accent)" }}
          >
            {pending ? "Finalizing…" : "Finalize"}
          </button>
        </form>
        <form action={formAction} className="contents">
          <input type="hidden" name="deliver" value="true" />
          <button
            type="submit"
            disabled={!ready || pending}
            className="rounded-md border px-4 py-1.5 text-sm font-medium disabled:opacity-50"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            {pending ? "…" : "Finalize + mark delivered"}
          </button>
        </form>
        <Feedback state={state} pending={pending} />
      </div>
    </section>
  );
}

function Feedback({
  state,
  pending,
}: {
  state: ProgressActionState;
  pending: boolean;
}) {
  if (pending) return null;
  if (!state) return null;
  if (state.ok) {
    return <SavedIndicator label="Finalized." />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
