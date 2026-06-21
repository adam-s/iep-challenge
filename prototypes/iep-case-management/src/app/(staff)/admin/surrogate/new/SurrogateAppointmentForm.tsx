"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface Candidate {
  id: string;
  label: string;
}

const TRIGGERS: Array<{ value: string; label: string; description: string }> = [
  {
    value: "no_parent_identifiable",
    label: "No parent can be identified",
    description: "LEA cannot identify any biological, adoptive, or surrogate parent for this child.",
  },
  {
    value: "parent_not_locatable",
    label: "Parent cannot be located",
    description: "Despite reasonable efforts, the LEA has been unable to discover the whereabouts of a parent.",
  },
  {
    value: "ward_of_state",
    label: "Ward of the State",
    description: "The student is in the custody of the State (CPS / DFPS).",
  },
  {
    value: "unaccompanied_homeless_youth",
    label: "Unaccompanied homeless youth (McKinney-Vento)",
    description: "Unaccompanied youth lacking fixed, regular, and adequate nighttime residence.",
  },
];

export function SurrogateAppointmentForm({
  candidates,
  prefilledStudentId,
}: {
  candidates: Candidate[];
  prefilledStudentId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [studentId, setStudentId] = useState(
    prefilledStudentId ?? candidates[0]?.id ?? "",
  );
  const [trigger, setTrigger] = useState(TRIGGERS[0].value);
  const [appointeeName, setAppointeeName] = useState("");
  const [appointeeEmail, setAppointeeEmail] = useState("");
  const [appointeeLanguage, setAppointeeLanguage] = useState("en");
  const [notes, setNotes] = useState("");

  function submit() {
    if (!studentId) {
      setError("Pick a student first.");
      return;
    }
    if (appointeeName.trim().length < 2) {
      setError("Appointee name is required.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/surrogate-appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          studentId,
          trigger,
          appointeeName: appointeeName.trim(),
          appointeeEmail: appointeeEmail.trim() || undefined,
          appointeeLanguage: appointeeLanguage || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(
          body.reason ?? body.error ?? `Couldn't appoint (HTTP ${res.status})`,
        );
        return;
      }
      router.push("/admin");
      router.refresh();
    });
  }

  return (
    <form className="space-y-6">
      <fieldset className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <legend className="text-title font-heading text-fg-default">
          Student
        </legend>
        <select
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          disabled={pending}
          className="w-full rounded-md border border-border-hairline bg-bg-surface px-2 py-1.5 text-body text-fg-default"
        >
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <legend className="text-title font-heading text-fg-default">
          §300.519 basis
        </legend>
        <p className="text-label text-fg-muted">
          Pick the condition that triggers this surrogate appointment.
        </p>
        <div className="space-y-2">
          {TRIGGERS.map((t) => (
            <label
              key={t.value}
              className="flex items-start gap-2 rounded-md border border-border-hairline bg-bg-surface-sunk p-3 text-body text-fg-default"
            >
              <input
                type="radio"
                name="trigger"
                value={t.value}
                checked={trigger === t.value}
                onChange={() => setTrigger(t.value)}
                disabled={pending}
                className="mt-1"
              />
              <span className="flex-1">
                <span className="block font-medium">{t.label}</span>
                <span className="block text-label text-fg-muted">
                  {t.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <legend className="text-title font-heading text-fg-default">
          Appointee
        </legend>
        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Full name
          <input
            type="text"
            value={appointeeName}
            onChange={(e) => setAppointeeName(e.target.value)}
            disabled={pending}
            placeholder="Patricia Jensen"
            className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          />
        </label>
        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Email (optional)
          <input
            type="email"
            value={appointeeEmail}
            onChange={(e) => setAppointeeEmail(e.target.value)}
            disabled={pending}
            placeholder="patricia.jensen@example.org"
            className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          />
        </label>
        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Preferred language
          <select
            value={appointeeLanguage}
            onChange={(e) => setAppointeeLanguage(e.target.value)}
            disabled={pending}
            className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1.5 text-body text-fg-default"
          >
            <option value="en">English</option>
            <option value="es">Spanish</option>
            <option value="vi">Vietnamese</option>
            <option value="zh">Chinese</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Notes (optional)
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={pending}
            placeholder="Background, contact preferences, anything to record."
            className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          />
        </label>
      </fieldset>

      <div className="flex items-center justify-between">
        <p className="text-label text-fg-subtle">
          Appointment takes effect immediately. Family rights transfer to the
          appointee.
        </p>
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className={cn(
            "rounded-md px-4 py-2 text-body font-medium transition-colors",
            pending
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-fg-default text-bg-canvas hover:opacity-90",
          )}
        >
          {pending ? "Appointing…" : "Appoint surrogate"}
        </button>
      </div>

      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </form>
  );
}
