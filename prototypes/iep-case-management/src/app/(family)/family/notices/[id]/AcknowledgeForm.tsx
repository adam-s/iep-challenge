"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function AcknowledgeForm({
  noticeId,
  alreadyAcknowledged,
  acknowledgedAt,
}: {
  noticeId: string;
  alreadyAcknowledged: boolean;
  acknowledgedAt?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(alreadyAcknowledged);

  function acknowledge() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/notices/${noticeId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "acknowledge" }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Couldn't acknowledge (HTTP ${res.status})`);
        return;
      }
      setDone(true);
      router.refresh();
    });
  }

  const formatted = acknowledgedAt
    ? new Date(acknowledgedAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={done || pending}
        onClick={acknowledge}
        className={cn(
          "w-full rounded-md px-4 py-3 text-body font-medium transition-colors",
          done
            ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
            : pending
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-fg-default text-bg-canvas hover:opacity-90",
        )}
      >
        {done
          ? formatted
            ? `Acknowledged ${formatted}`
            : "Acknowledged"
          : pending
            ? "Acknowledging…"
            : "I've read this"}
      </button>
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </div>
  );
}
