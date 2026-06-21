"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * OBL-008 — case manager stamps "implementation underway" on a finalized IEP
 * version. The server mirrors the timestamp onto each fanned-out implementer
 * notice (so gen-ed teachers + RSPs see a fixed starting date), and the
 * audit row gives compliance a record that the CM committed to a start date.
 */
export function MarkImplementingButton({
  versionId,
  alreadyStamped,
  stampedAt,
}: {
  versionId: string;
  alreadyStamped: boolean;
  stampedAt: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (alreadyStamped) {
    const date = stampedAt ? new Date(stampedAt).toLocaleDateString() : null;
    return (
      <span
        className="text-label text-status-ok-fg"
        aria-label={
          date
            ? `Implementation underway since ${date}`
            : "Implementation underway"
        }
      >
        ✓ Implementation underway{date ? ` · ${date}` : ""}
      </span>
    );
  }

  function onClick() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ieps/${versionId}/mark-implementing`, {
        method: "POST",
        headers: { "content-type": "application/json" },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to mark implementing");
        return;
      }
      router.refresh();
    });
  }

  const label = "Mark implementation underway — OBL-008";
  return (
    <div className="flex flex-col items-end gap-1">
      {error ? (
        <span className="text-label text-status-overdue-fg">{error}</span>
      ) : null}
      <Button
        onClick={onClick}
        disabled={pending}
        aria-label={label}
        title={label}
      >
        {pending ? "Marking…" : "Mark implementation underway"}
      </Button>
    </div>
  );
}
