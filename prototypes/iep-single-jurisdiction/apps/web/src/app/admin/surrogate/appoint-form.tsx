"use client";

import {
  SURROGATE_TRIGGERS,
  SURROGATE_TRIGGER_DESCRIPTION,
  SURROGATE_TRIGGER_LABEL,
  type SurrogateTrigger,
} from "@iep/domain/surrogate";
import { SavedIndicator } from "@iep/ui";
import { useActionState, useState } from "react";
import {
  appointSurrogateAction,
  type AppointActionState,
} from "./actions";

export function AppointForm({ studentId }: { studentId: string }) {
  const [state, formAction, pending] = useActionState<
    AppointActionState,
    FormData
  >(appointSurrogateAction, undefined);

  const [trigger, setTrigger] = useState<SurrogateTrigger>(
    SURROGATE_TRIGGERS[0],
  );
  const [appointeeName, setAppointeeName] = useState("");
  const [appointeeEmail, setAppointeeEmail] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState("");

  if (state?.ok) {
    return (
      <SavedIndicator
        variant="banner"
        label="Surrogate appointed."
        className="mt-3"
      >
        The new legal-party edge is now active; downstream consent and PWN flows
        route to them.
      </SavedIndicator>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-4 grid grid-cols-1 gap-3 rounded-md border p-4 md:grid-cols-2"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
      }}
    >
      <input type="hidden" name="studentId" value={studentId} />

      <label className="md:col-span-2 block">
        <span
          className="text-[11px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          §300.519 trigger
        </span>
        <select
          name="trigger"
          value={trigger}
          onChange={(e) => setTrigger(e.target.value as SurrogateTrigger)}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          {SURROGATE_TRIGGERS.map((t) => (
            <option key={t} value={t}>
              {SURROGATE_TRIGGER_LABEL[t]}
            </option>
          ))}
        </select>
        <span
          className="mt-1 block text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {SURROGATE_TRIGGER_DESCRIPTION[trigger]}
        </span>
      </label>

      <label className="block">
        <span
          className="text-[11px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Appointee name
        </span>
        <input
          name="appointeeName"
          type="text"
          required
          value={appointeeName}
          onChange={(e) => setAppointeeName(e.target.value)}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
      </label>

      <label className="block">
        <span
          className="text-[11px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Email (optional)
        </span>
        <input
          name="appointeeEmail"
          type="email"
          value={appointeeEmail}
          onChange={(e) => setAppointeeEmail(e.target.value)}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
      </label>

      <label className="block">
        <span
          className="text-[11px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Effective date
        </span>
        <input
          name="effectiveDate"
          type="date"
          value={effectiveDate}
          onChange={(e) => setEffectiveDate(e.target.value)}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
      </label>

      <label className="block md:col-span-2">
        <span
          className="text-[11px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Notes (optional)
        </span>
        <textarea
          name="notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={2000}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        />
      </label>

      <div className="md:col-span-2 flex items-center justify-between gap-3">
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            {state.error}
          </span>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={pending || appointeeName.trim().length < 2}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Appointing…" : "Appoint surrogate"}
        </button>
      </div>
    </form>
  );
}
