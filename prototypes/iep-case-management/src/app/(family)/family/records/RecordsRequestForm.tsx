"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface ChildOption {
  id: string;
  label: string;
}

const SCOPE_OPTIONS = [
  { value: "full_record", label: "Full record" },
  { value: "iep_only", label: "IEP only" },
  { value: "evaluation_reports", label: "Evaluation reports" },
  { value: "discipline", label: "Discipline records" },
  { value: "other", label: "Other (describe below)" },
];

export function RecordsRequestForm({
  requestingPartyPersonId,
  children,
}: {
  requestingPartyPersonId: string;
  children: ChildOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [studentId, setStudentId] = useState(children[0]?.id ?? "");
  const [scope, setScope] = useState("full_record");
  const [description, setDescription] = useState("");

  function submit() {
    if (!studentId) {
      setError("Pick a child first.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/records-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "create",
          studentId,
          requestingPartyPersonId,
          scope,
          description: description.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(
          body.reason ?? body.error ?? `Couldn't submit (HTTP ${res.status})`,
        );
        return;
      }
      setDescription("");
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="new-request"
      className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4"
    >
      <h2 id="new-request" className="text-title font-heading text-fg-default">
        New request
      </h2>

      <label className="flex flex-col gap-1 text-label text-fg-muted">
        Whose records?
        <select
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          disabled={pending}
          className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1.5 text-body text-fg-default"
        >
          {children.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-label text-fg-muted">
        What do you want a copy of?
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          disabled={pending}
          className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1.5 text-body text-fg-default"
        >
          {SCOPE_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-label text-fg-muted">
        Anything to add? (optional)
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={pending}
          placeholder="Specific date range, particular evaluation, etc."
          className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1.5 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
        />
      </label>

      <div className="flex items-center justify-between">
        <p className="text-label text-fg-subtle">
          The school must respond within 45 calendar days under FERPA §99.10.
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
          {pending ? "Submitting…" : "Submit request"}
        </button>
      </div>

      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </section>
  );
}
