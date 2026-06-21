"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

type GoalStatus = "Met" | "Continued" | "Modified" | "Discontinued" | "—";
type ServerStatus = "met" | "continued" | "modified" | "discontinued";

const STATUS_FG: Record<Exclude<GoalStatus, "—">, string> = {
  Met: "text-status-ok-fg bg-status-ok-surface border-status-ok-border",
  Continued:
    "text-status-info-fg bg-status-info-surface border-status-info-border",
  Modified:
    "text-status-warning-fg bg-status-warning-surface border-status-warning-border",
  Discontinued:
    "text-status-overdue-fg bg-status-overdue-surface border-status-overdue-border",
};

const NEXT: Record<GoalStatus, GoalStatus> = {
  "—": "Continued",
  Continued: "Met",
  Met: "Modified",
  Modified: "Discontinued",
  Discontinued: "Continued",
};

const TO_SERVER: Record<Exclude<GoalStatus, "—">, ServerStatus> = {
  Met: "met",
  Continued: "continued",
  Modified: "modified",
  Discontinued: "discontinued",
};

export function GoalStatusOverride({
  iepVersionId,
  goalId,
  initialStatus,
  windowStart,
  windowEnd,
  readOnly,
}: {
  iepVersionId: string;
  goalId: string;
  initialStatus: GoalStatus;
  windowStart: string;
  windowEnd: string;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<GoalStatus>(initialStatus);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function persist(next: Exclude<GoalStatus, "—">) {
    const res = await fetch(
      `/api/progress-reports/${iepVersionId}/entries`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          goalId,
          status: TO_SERVER[next],
          windowStart,
          windowEnd,
        }),
      },
    );
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.reason ?? body.error ?? "failed to save");
    }
  }

  function cycle() {
    if (readOnly || pending) return;
    const next = NEXT[status];
    if (next === "—") return;
    setStatus(next);
    setError(null);
    startTransition(() => {
      persist(next)
        .then(() => router.refresh())
        .catch((e: Error) => {
          setStatus(status);
          setError(e.message);
        });
    });
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      {status === "—" ? (
        <button
          type="button"
          onClick={cycle}
          disabled={readOnly || pending}
          className="rounded-md border border-border-hairline bg-bg-surface-muted px-2 py-0.5 text-label text-fg-muted hover:bg-bg-surface disabled:opacity-50"
        >
          {readOnly ? "No data" : "No data · pick status"}
        </button>
      ) : (
        <button
          type="button"
          onClick={cycle}
          disabled={readOnly || pending}
          className={cn(
            "rounded-md border px-2 py-0.5 text-label font-medium transition-colors disabled:opacity-70",
            STATUS_FG[status],
          )}
          aria-label={`Status: ${status}.${readOnly ? "" : " Click to change."}`}
        >
          {status}
        </button>
      )}
      {pending ? (
        <span className="text-micro text-fg-subtle">saving…</span>
      ) : null}
      {error ? (
        <span className="text-micro text-status-overdue-fg">{error}</span>
      ) : null}
    </span>
  );
}
