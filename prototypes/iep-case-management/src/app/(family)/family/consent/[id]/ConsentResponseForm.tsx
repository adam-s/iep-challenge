"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function ConsentResponseForm({
  consentId,
  studentId,
}: {
  consentId: string;
  studentId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function respond(decision: "received" | "refused") {
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "respond",
          consentId,
          studentId,
          decision,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Couldn't submit (HTTP ${res.status})`);
        return;
      }
      router.push("/family");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={pending}
          onClick={() => respond("received")}
          className={cn(
            "flex-1 rounded-md px-4 py-3 text-body font-medium transition-colors",
            pending
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-fg-default text-bg-canvas hover:opacity-90",
          )}
        >
          {pending ? "Sending…" : "Yes — I agree"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => respond("refused")}
          className={cn(
            "flex-1 rounded-md border border-border-default px-4 py-3 text-body font-medium transition-colors",
            pending
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-bg-surface text-fg-default hover:bg-bg-surface-muted",
          )}
        >
          No — I don&apos;t agree
        </button>
      </div>
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </div>
  );
}
