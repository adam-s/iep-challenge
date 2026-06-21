"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * IEP-version finalize action — Cluster 1 (handoff-post-mvp.md).
 * Transitions `iep_versions.approval_state: draft → effective` after
 * server-side revalidation of OBL-011 (per-goal structure) and OBL-033
 * (service ↔ goal-domain linkage). The server is the source of truth;
 * this component reflects whatever the server returns.
 */
export function FinalizeIepVersionButton({
  versionId,
  disabled,
  disabledReason,
}: {
  versionId: string;
  disabled: boolean;
  disabledReason: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ieps/${versionId}/finalize`, {
        method: "POST",
        headers: { "content-type": "application/json" },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to finalize");
        return;
      }
      router.refresh();
    });
  }

  const enabledLabel = "Finalize IEP version — mark effective";
  const disabledLabel = disabledReason
    ? `Finalize disabled — ${disabledReason}`
    : "Finalize disabled — fix the checks first";

  return (
    <div className="flex flex-col items-end gap-1">
      {error ? (
        <span className="text-label text-status-overdue-fg">{error}</span>
      ) : null}
      <Button
        onClick={onClick}
        disabled={disabled || pending}
        aria-label={disabled ? disabledLabel : enabledLabel}
        title={disabled ? disabledLabel : enabledLabel}
      >
        {pending ? "Finalizing…" : "Finalize IEP version"}
      </Button>
    </div>
  );
}
