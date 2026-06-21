"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState, useState } from "react";
import {
  updateNarrativeAction,
  type ProgressActionState,
} from "./actions";

export function NarrativeForm({
  studentId,
  iepVersionId,
  reportId,
  initialNarrative,
  disabled,
}: {
  studentId: string;
  iepVersionId: string;
  reportId: string;
  initialNarrative: string;
  disabled: boolean;
}) {
  const bound = updateNarrativeAction.bind(
    null,
    studentId,
    iepVersionId,
    reportId,
  );
  const [state, formAction, pending] = useActionState<
    ProgressActionState,
    FormData
  >(bound, undefined);
  const [narrative, setNarrative] = useState(initialNarrative);

  return (
    <form action={formAction} className="mt-3">
      <textarea
        name="narrative"
        rows={5}
        value={narrative}
        onChange={(e) => setNarrative(e.target.value)}
        disabled={disabled}
        placeholder="Write the summary the family will read first."
        className="w-full rounded-md border bg-white px-3 py-2 text-sm disabled:opacity-50"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <Feedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={disabled || pending}
          className="rounded-md px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Save narrative"}
        </button>
      </div>
    </form>
  );
}

function Feedback({
  state,
  pending,
}: {
  state: ProgressActionState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-[11px]" style={{ color: "var(--shell-muted)" }}>
        Saving…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator className="text-[11px]" />;
  }
  return (
    <span className="text-[11px] font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
