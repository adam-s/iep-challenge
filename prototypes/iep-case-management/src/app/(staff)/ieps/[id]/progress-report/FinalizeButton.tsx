"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function FinalizeButton({
  iepVersionId,
  studentId,
  windowStart,
  windowEnd,
  decidedCount,
  totalGoals,
}: {
  iepVersionId: string;
  studentId: string;
  windowStart: string;
  windowEnd: string;
  decidedCount: number;
  totalGoals: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const allDecided = decidedCount >= totalGoals && totalGoals > 0;

  function onClick() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(
        `/api/progress-reports/${iepVersionId}/finalize`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ windowStart, windowEnd }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to finalize");
        return;
      }
      // Land on the student page with the "Sent to family" banner so the
      // CM sees the win in context and the next student is one click away.
      router.push(`/students/${studentId}?delivered=progress-report`);
      router.refresh();
    });
  }

  return (
    <div className="sticky bottom-0 z-10 -mx-6 border-t border-border-hairline bg-bg-surface/95 px-6 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-[80rem] items-center gap-3">
        <span className="text-label text-fg-muted">
          <span className="font-numeric text-fg-default">
            {decidedCount}/{totalGoals}
          </span>{" "}
          goals decided
        </span>
        <div className="flex-1" />
        {error ? (
          <span className="text-label text-status-overdue-fg">{error}</span>
        ) : null}
        <Button
          onClick={onClick}
          disabled={!allDecided || pending}
          aria-label={
            allDecided
              ? "Finalize and deliver progress report"
              : "Finalize disabled — every goal needs a status"
          }
        >
          {pending ? "Sending…" : "Finalize & send to family"}
        </Button>
      </div>
    </div>
  );
}
