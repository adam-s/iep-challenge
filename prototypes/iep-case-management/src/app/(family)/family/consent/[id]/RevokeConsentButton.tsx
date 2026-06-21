"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * OBL-048 — family-side revoke verb. Posts to the existing
 * /api/consent action: "revoke" with district-supplied procedural-
 * safeguards strings so the auto-generated cessation-of-services PWN
 * draft has the boilerplate it needs.
 *
 * The actual revocation is destructive enough that we ask for a one-step
 * confirmation inline — no modal, but a two-tap gate so a misclick on
 * mobile doesn't end services for a child.
 */
export function RevokeConsentButton({
  consentId,
  studentId,
}: {
  consentId: string;
  studentId: string;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<"idle" | "confirming">("idle");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "revoke",
          consentId,
          studentId,
          district: {
            proceduralSafeguardsStatement:
              "You have rights under the Individuals with Disabilities Education Act (IDEA). A copy of your procedural safeguards was provided to you and is available in your portal.",
            parentAssistanceSources:
              "Your campus parent-support coordinator and your case manager can answer questions.",
          },
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to revoke");
        return;
      }
      router.refresh();
    });
  }

  if (stage === "idle") {
    return (
      <div className="rounded-md border border-border-hairline bg-bg-surface-sunk px-4 py-3">
        <p className="text-label text-fg-default">
          Already given consent and want to take it back? You can revoke it
          here.
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-2"
          onClick={() => setStage("confirming")}
        >
          Revoke this consent
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-status-warning-border bg-status-warning-surface px-4 py-3">
      <p className="text-label font-medium text-status-warning-fg">
        Revoke your consent?
      </p>
      <p className="mt-1 text-label text-status-warning-fg">
        Services tied to this consent will stop going forward. You can
        give consent again later. We'll send you a written notice
        confirming the change.
      </p>
      {error ? (
        <p className="mt-1 text-label text-status-overdue-fg">{error}</p>
      ) : null}
      <div className="mt-2 flex gap-2">
        <Button
          variant="destructive"
          size="sm"
          onClick={submit}
          disabled={pending}
        >
          {pending ? "Revoking…" : "Yes, revoke"}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setStage("idle")}
          disabled={pending}
        >
          Keep my consent
        </Button>
      </div>
    </div>
  );
}
