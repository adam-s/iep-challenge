"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * OBL-009 — one-tap "Prefill from my measurements." Mechanical summary of
 * the author's own measurement history this window; the author still owns
 * the final wording. Disabled when there are no measurements (server didn't
 * compute a narrative).
 */
export function PrefillNarrativeButton({
  iepVersionId,
  goalId,
  windowStart,
  windowEnd,
  prefilledNarrative,
  alreadySaved,
}: {
  iepVersionId: string;
  goalId: string;
  windowStart: string;
  windowEnd: string;
  prefilledNarrative: string | null;
  alreadySaved: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(alreadySaved);

  if (!prefilledNarrative) {
    return (
      <span className="text-micro text-fg-subtle">No measurements to summarize.</span>
    );
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(
        `/api/progress-reports/${iepVersionId}/entries`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            goalId,
            narrative: prefilledNarrative,
            windowStart,
            windowEnd,
          }),
        },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? "failed to save");
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-1">
      <div className="flex items-baseline gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={submit}
          disabled={pending || saved}
          aria-label={
            saved
              ? "Narrative prefilled and saved"
              : "Prefill this goal's narrative from my measurements"
          }
        >
          {saved ? "✓ Narrative prefilled" : pending ? "Saving…" : "Prefill from my measurements"}
        </Button>
        {error ? (
          <span className="text-micro text-status-overdue-fg">{error}</span>
        ) : null}
      </div>
      <p className="text-micro text-fg-subtle italic">{prefilledNarrative}</p>
    </div>
  );
}
