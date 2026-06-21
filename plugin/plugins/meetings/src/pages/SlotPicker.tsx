"use client";

/**
 * SlotPicker — client-side write surface for iter 13.5's
 * click-to-schedule wire-up.
 *
 * Renders a row of slot buttons under the (read-only)
 * AvailabilityHeatmap. Clicking a slot fires
 * meetings.scheduleMeeting with the slot's ISO timestamp. The
 * "currently scheduled" slot is highlighted; clicking the same
 * slot a second time is a no-op (still fires the action — the
 * value matches, the audit row records the re-confirmation).
 *
 * Persona awareness is upstream — SchedulePage only mounts this
 * for personas with potential CASE_MANAGES rights. The action
 * itself is policy-gated, so a clicked-through call that lacks
 * the edge denies and the error surfaces here.
 */
import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useServerAction } from "@plugin/ui";
import { scheduleMeetingActionRef } from "../apiRefs.js";

export interface PickableSlot {
  readonly id: string;
  readonly label: string;
  readonly sublabel: string | null;
  readonly at: string;
}

interface Props {
  readonly meetingId: string;
  readonly currentScheduledAt: string | null;
  readonly slots: readonly PickableSlot[];
}

export function SlotPicker({
  meetingId,
  currentScheduledAt,
  slots,
}: Props): React.ReactElement {
  const scheduleMeeting = useServerAction(scheduleMeetingActionRef);
  const router = useRouter();
  const [optimistic, setOptimistic] = useState<string | null>(
    currentScheduledAt,
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const pick = useCallback(
    (at: string): void => {
      setError(null);
      setOptimistic(at);
      startTransition(async () => {
        const result = await scheduleMeeting({ meetingId, scheduledAt: at });
        if (!result.ok) {
          setOptimistic(currentScheduledAt);
          setError(result.error);
          return;
        }
        router.refresh();
      });
    },
    [meetingId, scheduleMeeting, router, currentScheduledAt],
  );

  return (
    <section
      data-slot-picker
      className="rounded-md border p-4"
      style={{
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-surface)",
      }}
    >
      <h2
        className="mb-3 text-xs font-semibold uppercase tracking-eyebrow text-muted"
        
      >
        Pick a slot
      </h2>
      <div className="flex flex-wrap gap-2">
        {slots.map((slot) => {
          const selected = optimistic === slot.at;
          return (
            <button
              key={slot.id}
              type="button"
              data-slot={slot.id}
              data-selected={selected ? "true" : "false"}
              onClick={() => pick(slot.at)}
              disabled={pending}
              className="flex flex-col items-center rounded px-3 py-2 text-label transition-colors"
              style={{
                background: selected
                  ? "var(--ui-accent-soft)"
                  : "var(--ui-canvas-soft)",
                color: selected ? "var(--ui-accent)" : "var(--ui-ink)",
                border: selected
                  ? "1px solid var(--ui-accent-soft-border)"
                  : "1px solid var(--ui-hairline)",
                fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
                cursor: pending ? "wait" : "pointer",
                minWidth: "72px",
              }}
            >
              <span className="font-semibold">{slot.label}</span>
              {slot.sublabel !== null && (
                <span
                  className="mt-0.5 text-label text-subtle"
                  
                >
                  {slot.sublabel}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {error !== null && (
        <p
          data-slot-picker-error
          className="mt-3 text-xs text-danger"
          
        >
          {error}
        </p>
      )}
      <p
        className="mt-3 text-xs text-subtle"
        
      >
        {optimistic !== null ? (
          <>
            Currently scheduled for{" "}
            <span
              data-current-scheduled-at
              style={{
                fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
                color: "var(--ui-accent)",
              }}
            >
              {new Date(optimistic).toLocaleString()}
            </span>
            . Click another slot to re-schedule before notice is sent.
          </>
        ) : (
          "No slot picked yet. Pick one — the parent sees the proposal in their inbox."
        )}
      </p>
    </section>
  );
}
