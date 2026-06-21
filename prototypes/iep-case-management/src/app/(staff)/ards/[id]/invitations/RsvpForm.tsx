"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * Implementer self-RSVP form. Two paths: accept (no input required) or
 * decline-with-input (written input required, OBL-049). POSTs to
 * /api/ards/[id]/rsvp.
 */
export function RsvpForm({
  meetingId,
  alreadyResponded,
}: {
  meetingId: string;
  alreadyResponded:
    | { kind: "confirmed"; confirmedAt: string }
    | { kind: "excused"; writtenInput?: string }
    | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showDeclineForm, setShowDeclineForm] = useState(false);
  const [writtenInput, setWrittenInput] = useState("");

  function accept() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ards/${meetingId}/rsvp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ response: "accept" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to accept");
        return;
      }
      router.refresh();
    });
  }

  function decline() {
    setError(null);
    const text = writtenInput.trim();
    if (text.length === 0) {
      setError("Written input is required when declining.");
      return;
    }
    startTransition(async () => {
      const res = await fetch(`/api/ards/${meetingId}/rsvp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ response: "decline_with_input", writtenInput: text }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to record decline");
        return;
      }
      router.refresh();
    });
  }

  if (alreadyResponded?.kind === "confirmed") {
    return (
      <p className="rounded-md border border-status-ok-border bg-status-ok-surface px-3 py-2 text-label text-status-ok-fg">
        You confirmed attendance{" "}
        {new Date(alreadyResponded.confirmedAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })}
        .
      </p>
    );
  }
  if (alreadyResponded?.kind === "excused") {
    return (
      <div className="space-y-2 rounded-md border border-status-warning-border bg-status-warning-surface px-3 py-3 text-label text-status-warning-fg">
        <p className="font-medium">You declined with written input on file.</p>
        {alreadyResponded.writtenInput ? (
          <p className="text-fg-default">{alreadyResponded.writtenInput}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
      <div className="flex items-center gap-2">
        <Button onClick={accept} disabled={pending}>
          Accept attendance
        </Button>
        <Button
          onClick={() => setShowDeclineForm((v) => !v)}
          variant="ghost"
        >
          {showDeclineForm ? "Cancel decline" : "Decline with written input"}
        </Button>
      </div>
      {showDeclineForm ? (
        <div className="space-y-2 rounded-md border border-border-hairline bg-bg-surface-muted p-3">
          <p className="text-label font-medium text-fg-default">
            Written input
          </p>
          <p className="text-label text-fg-muted">
            §300.321(e) — your input on this student in your curriculum area
            substitutes for attendance. The team will read this in lieu of
            you being there.
          </p>
          <textarea
            rows={4}
            value={writtenInput}
            onChange={(e) => setWrittenInput(e.target.value)}
            placeholder="What you'd want the team to know about this student in your area."
            className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          />
          <div className="flex items-center gap-2">
            <Button onClick={decline} disabled={pending}>
              {pending ? "Recording…" : "Record decline + input"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
