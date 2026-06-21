"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { prettyState, type EvaluationState } from "@/lib/machines/evaluation";

export function TransitionButton({
  evaluationId,
  currentState,
  nextState,
  blockedReason,
}: {
  evaluationId: string;
  currentState: EvaluationState;
  nextState: EvaluationState | null;
  blockedReason: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState("");

  const needsOutcome = currentState === "report_finalized";

  function onClick() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(
        `/api/evaluations/${evaluationId}/transition`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            patch: needsOutcome ? { eligibilityOutcome: outcome } : {},
          }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed");
        return;
      }
      router.refresh();
    });
  }

  if (!nextState) {
    return (
      <section className="rounded-lg border border-status-ok-border bg-status-ok-surface px-4 py-3">
        <p className="text-label font-medium text-status-ok-fg">
          {currentState === "eligibility_determined"
            ? "Evaluation closed."
            : blockedReason ?? "No further transition available."}
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-2 rounded-lg border border-border-hairline bg-bg-surface px-4 py-3">
      <p className="text-label text-fg-muted">Next step</p>
      <p className="text-title font-heading text-fg-default">
        {prettyState(nextState)}
      </p>
      {blockedReason ? (
        <p className="text-label text-status-warning-fg">{blockedReason}</p>
      ) : null}
      {needsOutcome ? (
        <input
          type="text"
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          placeholder="Eligibility outcome (e.g. Eligible — SLD)"
          className="w-full rounded-md border border-border-hairline bg-bg-canvas px-2 py-1 text-label text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
        />
      ) : null}
      <Button
        onClick={onClick}
        disabled={
          pending ||
          !!blockedReason ||
          (needsOutcome && !outcome.trim())
        }
      >
        {pending ? "Saving…" : `Advance to ${prettyState(nextState)}`}
      </Button>
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </section>
  );
}
