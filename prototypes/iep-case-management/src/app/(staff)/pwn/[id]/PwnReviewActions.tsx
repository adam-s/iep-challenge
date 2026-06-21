"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function PwnReviewActions({
  pwnId,
  studentId,
  alreadyDelivered,
  canDeliver = true,
  blockedReason,
}: {
  pwnId: string;
  studentId: string;
  alreadyDelivered: boolean;
  canDeliver?: boolean;
  blockedReason?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [note, setNote] = useState("");

  function deliver() {
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/pwn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "deliver",
          pwnId,
          studentId,
          deliveryChannel: "in_app",
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Couldn't deliver (HTTP ${res.status})`);
        return;
      }
      // Post-deliver destination: land on the student page with a transient
      // banner so the reviewer sees the win in context and the next care
      // gap is one click away — instead of being dumped back on the queue.
      router.push(`/students/${studentId}?delivered=pwn`);
      router.refresh();
    });
  }

  function returnWithNote() {
    if (note.trim().length < 8) {
      setError("Tell the case manager what to fix (at least 8 characters).");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/pwn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "return",
          pwnId,
          studentId,
          note: note.trim(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Couldn't return (HTTP ${res.status})`);
        return;
      }
      router.push("/admin");
      router.refresh();
    });
  }

  if (alreadyDelivered) {
    return (
      <p className="rounded-md border border-status-ok-border bg-status-ok-surface px-4 py-3 text-body text-status-ok-fg">
        Already signed and delivered. No further action needed.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={deliver}
          disabled={pending || !canDeliver}
          className={cn(
            "flex-1 rounded-md px-4 py-3 text-body font-medium transition-colors",
            pending || !canDeliver
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-fg-default text-bg-canvas hover:opacity-90",
          )}
        >
          {pending ? "Working…" : "Sign and send"}
        </button>
        <button
          type="button"
          onClick={() => setReturnOpen((v) => !v)}
          disabled={pending}
          className={cn(
            "flex-1 rounded-md border border-border-default px-4 py-3 text-body font-medium transition-colors sm:flex-none",
            "bg-bg-surface text-fg-default hover:bg-bg-surface-muted",
          )}
        >
          Return with note
        </button>
      </div>
      {returnOpen ? (
        <div className="space-y-2 rounded-md border border-border-hairline bg-bg-surface-sunk p-3">
          <label
            htmlFor="return-note"
            className="block text-label font-medium text-fg-default"
          >
            What needs to change?
          </label>
          <textarea
            id="return-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
            placeholder="The case manager will see this on the drafter."
          />
          <button
            type="button"
            onClick={returnWithNote}
            disabled={pending}
            className={cn(
              "rounded-md px-3 py-1.5 text-label font-medium",
              pending
                ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
                : "bg-status-warning-fg text-bg-canvas hover:opacity-90",
            )}
          >
            Send back to case manager
          </button>
        </div>
      ) : null}
      {!canDeliver && blockedReason ? (
        <p className="text-label text-status-warning-fg">{blockedReason}</p>
      ) : null}
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </div>
  );
}
