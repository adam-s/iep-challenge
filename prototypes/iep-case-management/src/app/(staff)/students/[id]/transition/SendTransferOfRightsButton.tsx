"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function SendTransferOfRightsButton({
  studentId,
  iepVersionId,
}: {
  studentId: string;
  iepVersionId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sentCount, setSentCount] = useState<number | null>(null);

  function send() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(
        `/api/students/${studentId}/transfer-of-rights-notice`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ iepVersionId, channel: "in_app" }),
        },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? `Couldn't send (HTTP ${res.status})`);
        return;
      }
      const body = await res.json();
      setSentCount(body.recipientsNotified);
      router.refresh();
    });
  }

  if (sentCount != null) {
    return (
      <p className="text-label text-status-ok-fg">
        Sent to {sentCount} legal {sentCount === 1 ? "party" : "parties"}. They'll
        see a plain-language transfer-of-rights notice on the family side.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={send}
        disabled={pending}
        className={cn(
          "rounded-md px-4 py-2 text-body font-medium transition-colors",
          pending
            ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
            : "bg-status-warning-fg text-bg-canvas hover:opacity-90",
        )}
      >
        {pending ? "Sending…" : "Send transfer-of-rights notice"}
      </button>
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </div>
  );
}
