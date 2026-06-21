"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type {
  TransferEvent,
  TransferSnapshot,
} from "@/lib/students/transfer";

const NEXT_LABEL: Record<NonNullable<TransferEvent["kind"]>, string> = {
  initiate: "Start transfer-out",
  intake: "Start transfer-in",
  mark_records_sent: "Mark records sent",
  mark_records_received: "Mark records received",
  mark_comparable_services_started: "Mark comparable services started",
  mark_receiving_ard_held: "Mark receiving ARD held",
  close: "Close transfer",
};

type Direction = "out" | "in";

export function TransferWizard({
  studentId,
  studentName,
  snapshot,
  suggestedKind,
  schoolDaysUntilDeadline: _schoolDaysUntilDeadline,
  calendarDaysUntilArd: _calendarDaysUntilArd,
}: {
  studentId: string;
  studentName: string;
  snapshot: TransferSnapshot | null;
  suggestedKind: TransferEvent["kind"] | null;
  schoolDaysUntilDeadline: number | null;
  calendarDaysUntilArd: number | null;
}) {
  void studentName;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Form state for initiate / intake.
  const [direction, setDirection] = useState<Direction>("out");
  const [partnerLea, setPartnerLea] = useState("");
  const [notes, setNotes] = useState("");

  function post(path: "transfer-out" | "transfer-in", body: object) {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/students/${studentId}/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        setError(b.reason ?? b.error ?? `HTTP ${res.status}`);
        return;
      }
      setPartnerLea("");
      setNotes("");
      router.refresh();
    });
  }

  // Fresh-transfer landing.
  if (snapshot == null) {
    return (
      <section className="space-y-4 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setDirection("out")}
            className={cn(
              "flex-1 rounded-md border px-4 py-3 text-left text-body font-medium transition-colors",
              direction === "out"
                ? "border-fg-default bg-bg-surface-muted"
                : "border-border-hairline bg-bg-surface hover:bg-bg-surface-muted",
            )}
          >
            <span className="block text-fg-default">Transfer-out</span>
            <span className="block text-label text-fg-muted">
              The student is leaving the district. Tracks 10-school-day records
              transmittal under §300.323(g).
            </span>
          </button>
          <button
            type="button"
            onClick={() => setDirection("in")}
            className={cn(
              "flex-1 rounded-md border px-4 py-3 text-left text-body font-medium transition-colors",
              direction === "in"
                ? "border-fg-default bg-bg-surface-muted"
                : "border-border-hairline bg-bg-surface hover:bg-bg-surface-muted",
            )}
          >
            <span className="block text-fg-default">Transfer-in</span>
            <span className="block text-label text-fg-muted">
              The student is arriving. Tracks comparable services and the
              30-day receiving ARD under §300.323(e)/(f).
            </span>
          </button>
        </div>

        <label className="flex flex-col gap-1 text-label text-fg-muted">
          {direction === "out" ? "Receiving LEA name" : "Sending LEA name"}
          <input
            type="text"
            value={partnerLea}
            onChange={(e) => setPartnerLea(e.target.value)}
            placeholder={direction === "out" ? "Westlake ISD" : "Highland Park ISD"}
            className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
            disabled={pending}
          />
        </label>

        <label className="flex flex-col gap-1 text-label text-fg-muted">
          Notes (optional)
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Family contact, expected move date, anything relevant."
            className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
            disabled={pending}
          />
        </label>

        <div className="flex items-center justify-between">
          <p className="text-label text-fg-subtle">
            §300.323 obligations begin the moment you click submit.
          </p>
          <button
            type="button"
            onClick={() => {
              if (partnerLea.trim().length === 0) {
                setError("Partner LEA name is required.");
                return;
              }
              const path = direction === "out" ? "transfer-out" : "transfer-in";
              const action = direction === "out" ? "initiate" : "intake";
              post(path, {
                action,
                partnerLea: partnerLea.trim(),
                notes: notes.trim() || undefined,
              });
            }}
            disabled={pending}
            className={cn(
              "rounded-md px-4 py-2 text-body font-medium transition-colors",
              pending
                ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
                : "bg-fg-default text-bg-canvas hover:opacity-90",
            )}
          >
            {pending
              ? "Working…"
              : direction === "out"
                ? "Start transfer-out"
                : "Start transfer-in"}
          </button>
        </div>

        {error ? (
          <p className="text-label text-status-overdue-fg">{error}</p>
        ) : null}
      </section>
    );
  }

  // In-flight wizard — single next-action affordance.
  if (snapshot.status === "closed" || suggestedKind == null) {
    return (
      <section className="rounded-lg border border-status-ok-border bg-status-ok-surface p-4 text-body text-status-ok-fg">
        Transfer closed. No further actions required.
      </section>
    );
  }

  const path: "transfer-out" | "transfer-in" =
    snapshot.direction === "out" ? "transfer-out" : "transfer-in";

  return (
    <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
      <h2 className="text-title font-heading text-fg-default">Next action</h2>
      <label className="flex flex-col gap-1 text-label text-fg-muted">
        Notes (optional)
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any context to record alongside this action."
          className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          disabled={pending}
        />
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            post(path, {
              action: suggestedKind,
              notes: notes.trim() || undefined,
            })
          }
          disabled={pending}
          className={cn(
            "rounded-md px-4 py-2 text-body font-medium transition-colors",
            pending
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-fg-default text-bg-canvas hover:opacity-90",
          )}
        >
          {pending ? "Working…" : NEXT_LABEL[suggestedKind]}
        </button>
        {suggestedKind !== "close" ? (
          <button
            type="button"
            onClick={() =>
              post(path, {
                action: "close",
                notes: notes.trim() || undefined,
              })
            }
            disabled={pending}
            className="rounded-md border border-border-default bg-bg-surface px-4 py-2 text-body font-medium text-fg-default hover:bg-bg-surface-muted"
          >
            Close transfer
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </section>
  );
}
