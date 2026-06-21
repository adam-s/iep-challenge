"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function IaesCloseButton({
  iaesId,
  defaultDate,
}: {
  iaesId: string;
  defaultDate: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const initial = today < defaultDate ? today : defaultDate;
  const [actualEndDate, setActualEndDate] = useState(initial);

  function close() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/discipline/${iaesId}/iaes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "set_actual_end", actualEndDate }),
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
      <span className="inline-flex items-center gap-1">
        <input
          type="date"
          value={actualEndDate}
          onChange={(e) => setActualEndDate(e.target.value)}
          className="rounded-md border border-border-hairline bg-bg-surface px-2 py-1 text-label text-fg-default"
        />
        <button
          type="button"
          onClick={close}
          disabled={pending}
          className={cn(
            "rounded-md border border-border-default px-2 py-1 text-label font-medium",
            pending
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-bg-surface text-fg-default hover:bg-bg-surface-muted",
          )}
        >
          {pending ? "Closing…" : "Close placement"}
        </button>
      </span>
      {error ? (
        <span className="text-label text-status-overdue-fg">{error}</span>
      ) : null}
    </span>
  );
}
