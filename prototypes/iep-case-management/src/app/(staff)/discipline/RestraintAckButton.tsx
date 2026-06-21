"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function RestraintAckButton({
  restraintId,
  needsParentNotice,
}: {
  restraintId: string;
  needsParentNotice: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function document() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/discipline/${restraintId}/restraint-ack`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "document_tea_format",
          ...(needsParentNotice
            ? { parentNotifiedAt: new Date().toISOString() }
            : {}),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? `HTTP ${res.status}`);
        return;
      }
      router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={document}
        disabled={pending}
        className={cn(
          "rounded-md border border-border-default px-2 py-1 text-label font-medium",
          pending
            ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
            : "bg-bg-surface text-fg-default hover:bg-bg-surface-muted",
        )}
      >
        {pending ? "Recording…" : "Mark TEA-format documented"}
      </button>
      {error ? (
        <span className="text-label text-status-overdue-fg">{error}</span>
      ) : null}
    </span>
  );
}
