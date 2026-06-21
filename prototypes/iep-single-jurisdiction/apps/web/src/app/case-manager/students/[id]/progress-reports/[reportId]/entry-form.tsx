"use client";

import { SavedIndicator } from "@iep/ui";
import { useActionState, useState } from "react";
import { saveEntryAction, type ProgressActionState } from "./actions";

type EntryStatus = "met" | "continued" | "modified" | "discontinued";

const STATUSES: { key: EntryStatus; label: string }[] = [
  { key: "met", label: "Goal met" },
  { key: "continued", label: "Continuing" },
  { key: "modified", label: "Adjusted" },
  { key: "discontinued", label: "Discontinued" },
];

export function EntryForm({
  studentId,
  iepVersionId,
  reportId,
  goalId,
  initialStatus,
  initialNarrative,
  disabled,
}: {
  studentId: string;
  iepVersionId: string;
  reportId: string;
  goalId: string;
  initialStatus: EntryStatus | null;
  initialNarrative: string;
  disabled: boolean;
}) {
  const bound = saveEntryAction.bind(
    null,
    studentId,
    iepVersionId,
    reportId,
    goalId,
  );
  const [state, formAction, pending] = useActionState<
    ProgressActionState,
    FormData
  >(bound, undefined);
  const [status, setStatus] = useState<EntryStatus | "">(initialStatus ?? "");
  const [narrative, setNarrative] = useState(initialNarrative);

  return (
    <form action={formAction} className="mt-3">
      <input type="hidden" name="status" value={status} />
      <div className="flex flex-wrap gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setStatus(s.key)}
            disabled={disabled}
            aria-pressed={status === s.key}
            className="rounded-md border px-3 py-1 text-xs font-medium disabled:opacity-50"
            style={{
              background: status === s.key ? "#eef0fb" : "#ffffff",
              borderColor:
                status === s.key
                  ? "rgba(94,106,210,0.4)"
                  : "var(--shell-hairline)",
              color: status === s.key ? "var(--shell-accent)" : "var(--shell-muted)",
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <textarea
        name="narrative"
        rows={3}
        value={narrative}
        onChange={(e) => setNarrative(e.target.value)}
        disabled={disabled}
        placeholder="What the team saw this window — observable evidence, not generalities."
        className="mt-3 w-full rounded-md border bg-white px-3 py-2 text-sm disabled:opacity-50"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <Feedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={disabled || pending || !status}
          className="rounded-md px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Save entry"}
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
