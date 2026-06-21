"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function SendNoticeButton({
  iepVersionId,
  recipientPersonId,
  label = "Send",
}: {
  iepVersionId: string;
  recipientPersonId: string;
  label?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function go() {
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/notices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "send",
          iepVersionId,
          recipientPersonId,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Couldn't send (HTTP ${res.status})`);
        return;
      }
      router.refresh();
    });
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={go}
        disabled={pending}
        className={
          pending
            ? "shrink-0 cursor-not-allowed text-label font-medium text-fg-muted"
            : "shrink-0 text-label font-medium text-status-info-fg hover:underline"
        }
      >
        {pending ? "Sending…" : label}
      </button>
      {error ? (
        <span className="text-label text-status-overdue-fg">{error}</span>
      ) : null}
    </span>
  );
}
