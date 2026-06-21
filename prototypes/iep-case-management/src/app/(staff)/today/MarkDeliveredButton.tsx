"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * Cluster 11 optimistic update: flip the button to ✓ Delivered before the
 * server confirms. On failure, revert and surface a retry. The server-side
 * /today re-renders via router.refresh() so the optimistic state reconciles
 * with the persisted truth automatically.
 */
export function MarkDeliveredButton({
  supportId,
  studentId,
  lessonId,
}: {
  supportId: string;
  studentId: string;
  lessonId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimisticDelivered, setOptimisticDelivered] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    setError(null);
    setOptimisticDelivered(true);
    startTransition(async () => {
      const res = await fetch("/api/support-deliveries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          supportId,
          studentId,
          lessonId,
          deliveredState: "delivered",
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? "failed");
        setOptimisticDelivered(false);
        return;
      }
      router.refresh();
    });
  }

  if (optimisticDelivered) {
    return (
      <span
        className="text-label font-medium text-status-ok-fg"
        aria-live="polite"
      >
        ✓ Delivered{pending ? " · saving…" : ""}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {error ? (
        <span className="text-micro text-status-overdue-fg">
          {error} · <button onClick={onClick} className="underline">retry</button>
        </span>
      ) : null}
      <Button
        size="sm"
        onClick={onClick}
        disabled={pending}
        aria-label="Mark this support delivered"
      >
        Mark delivered
      </Button>
    </div>
  );
}
