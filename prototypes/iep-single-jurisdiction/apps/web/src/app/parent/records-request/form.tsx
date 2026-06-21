"use client";

import { useActionState } from "react";
import {
  fileRecordsRequestAction,
  type FileRecordsRequestState,
} from "./actions";

interface StudentOption {
  id: string;
  name: string;
}

interface RecordsRequestFormProps {
  students: StudentOption[];
}

// Closed scope vocabulary — mirrors the family-friendly buckets the
// admin queue groups requests by. "Other" lets the parent describe a
// custom scope in the description box.
const SCOPE_OPTIONS = [
  { value: "full_record", label: "Everything in my child's file" },
  { value: "evaluations", label: "Evaluation reports" },
  { value: "iep_history", label: "Plans on file (current and past)" },
  { value: "progress_reports", label: "Progress reports" },
  { value: "discipline", label: "Discipline records" },
  { value: "other", label: "Something else (describe below)" },
];

export function RecordsRequestForm({ students }: RecordsRequestFormProps) {
  const [state, formAction, pending] = useActionState<
    FileRecordsRequestState,
    FormData
  >(fileRecordsRequestAction, undefined);

  if (students.length === 0) {
    return (
      <p
        className="rounded-md border px-4 py-3 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        No children on file under your account. If this looks wrong,
        contact your case manager.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <fieldset
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <legend
          className="px-2 text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Which child
        </legend>
        {students.length === 1 ? (
          <>
            <input type="hidden" name="studentId" value={students[0].id} />
            <p className="mt-2 text-sm" style={{ color: "var(--shell-ink)" }}>
              {students[0].name}
            </p>
          </>
        ) : (
          <select
            name="studentId"
            required
            className="mt-2 w-full rounded-md border bg-white px-3 py-2 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
            defaultValue={students[0].id}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </fieldset>

      <fieldset
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <legend
          className="px-2 text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          What you'd like to see
        </legend>
        <div className="mt-3 space-y-2">
          {SCOPE_OPTIONS.map((opt, i) => (
            <label
              key={opt.value}
              className="flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <input
                type="radio"
                name="scope"
                value={opt.value}
                defaultChecked={i === 0}
                required
                className="mt-1"
              />
              <span style={{ color: "var(--shell-ink)" }}>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset
        className="rounded-lg border bg-white p-5"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <legend
          className="px-2 text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Anything else we should know? (optional)
        </legend>
        <textarea
          name="description"
          rows={4}
          placeholder="For example: 'I'd like records covering this school year only' or 'I need these by Friday for an upcoming meeting.'"
          className="mt-3 w-full rounded-md border bg-white px-3 py-2 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
        />
      </fieldset>

      <p
        className="rounded-md border bg-white px-3 py-2 text-[12px]"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        The school has 45 days to respond. If you have a meeting coming
        up, the deadline shortens automatically — they have to share
        records before the meeting.
      </p>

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
      {state?.ok ? (
        <p
          className="rounded-md border px-3 py-2 text-[12px]"
          style={{
            borderColor: "rgba(31,107,58,0.32)",
            background: "#eaf7f0",
            color: "#1f6b3a",
          }}
        >
          Your request was sent {new Date(state.at).toLocaleString()}. The
          admin team will see it in their queue.
        </p>
      ) : null}

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-2 text-sm font-medium"
          style={{
            background: pending ? "#e5e7ee" : "var(--shell-ink)",
            color: pending ? "var(--shell-muted)" : "white",
          }}
        >
          {pending ? "Sending…" : "Send request"}
        </button>
      </div>
    </form>
  );
}
