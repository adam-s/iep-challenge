"use client";

/**
 * EventOverflowPill — the "+N more" trigger pill + click-popover
 * shared between Week and Day views.
 *
 * Visual contract:
 *   - Pill matches the chart's event-block treatment: rounded-md,
 *     hairline border, accent text on canvas-soft background.
 *   - Popover anchors to the pill, uses position:fixed so it can
 *     escape the calendar's scroll container, and clamps inside
 *     the viewport (flips left when it would overflow right,
 *     pins top when it would overflow bottom).
 *   - Body: header strip with count + close button; bulleted
 *     list with tone dot, two-line title, right-aligned time
 *     range, hairline divider between rows.
 *   - Dismiss: click outside, press Escape, or click the X.
 *
 * Typography + spacing all token-driven so this reads as one
 * of the app's primitives, not a one-off.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@plugin/ui";
import { X } from "lucide-react";
import type { CalendarEvent } from "../apiRefs.js";
import { TONE_BG, TONE_BORDER, TONE_TEXT } from "./calendarShared.js";

const POPOVER_WIDTH_PX = 320;
const POPOVER_MARGIN_PX = 8;

export function EventOverflowPill({
  events,
}: {
  events: readonly CalendarEvent[];
}): ReactNode {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // Compute popover position when opened, with viewport clamping.
  useEffect(() => {
    if (!open || triggerRef.current === null) {
      setPos(null);
      return;
    }
    const t = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const estHeight = Math.min(420, 80 + events.length * 44);
    // Default: open to the right of the trigger, aligned with top.
    let left = t.right + POPOVER_MARGIN_PX;
    let top = t.top;
    // Right-edge overflow: flip to the LEFT of the trigger.
    if (left + POPOVER_WIDTH_PX + POPOVER_MARGIN_PX > vw) {
      left = t.left - POPOVER_WIDTH_PX - POPOVER_MARGIN_PX;
    }
    // Left-edge overflow: pin to the viewport edge.
    if (left < POPOVER_MARGIN_PX) {
      left = POPOVER_MARGIN_PX;
    }
    // Bottom-edge overflow: shift up so the popover ends at the
    // viewport bottom (with margin).
    if (top + estHeight + POPOVER_MARGIN_PX > vh) {
      top = Math.max(POPOVER_MARGIN_PX, vh - estHeight - POPOVER_MARGIN_PX);
    }
    setPos({ top, left });
  }, [open, events.length]);

  // Dismiss on outside-click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent): void => {
      const target = e.target as Node;
      if (
        popoverRef.current !== null &&
        !popoverRef.current.contains(target) &&
        triggerRef.current !== null &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return (): void => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const sorted = [...events].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  );
  const earliest = sorted[0];
  const earliestLabel =
    earliest !== undefined
      ? new Date(earliest.start).toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        })
      : "";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-full w-full items-center justify-center rounded-md border text-meta font-semibold transition-colors"
        style={{
          background: "var(--ui-accent-soft)",
          color: "var(--ui-accent)",
          borderColor: "var(--ui-accent-soft-border)",
        }}
        data-overflow-pill={String(events.length)}
        aria-haspopup="dialog"
        aria-expanded={open ? "true" : "false"}
      >
        + {String(events.length)} more
      </button>
      {open && pos !== null && (
        <div
          ref={popoverRef}
          className="fixed z-50 rounded-md border bg-surface shadow-lg"
          style={{
            top: pos.top,
            left: pos.left,
            width: POPOVER_WIDTH_PX,
            borderColor: "var(--ui-hairline)",
          }}
          data-overflow-popover
          role="dialog"
          aria-label="Overflow events"
        >
          {/* Header */}
          <header
            className="flex items-center justify-between border-b px-3 py-2"
            style={{ borderColor: "var(--ui-hairline)" }}
          >
            <div className="min-w-0">
              <div className="text-meta font-semibold text-ink">
                {String(events.length)} events
              </div>
              {earliestLabel !== "" && (
                <div className="text-label text-muted">{earliestLabel}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-muted hover:bg-canvas-soft"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </header>
          {/* Body — scrollable if many events */}
          <ul
            className="max-h-[360px] overflow-y-auto"
            style={{ scrollbarGutter: "stable" }}
          >
            {sorted.map((e, i) => (
              <li
                key={e.id}
                className={
                  i > 0 ? "border-t" : ""
                }
                style={i > 0 ? { borderColor: "var(--ui-hairline-soft)" } : undefined}
              >
                <Link
                  href={e.drillRoute}
                  className="flex items-start gap-2 px-3 py-2 transition-colors hover:bg-canvas-soft"
                >
                  <span
                    className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full"
                    style={{
                      background: TONE_BG[e.tone],
                      border: `1px solid ${TONE_BORDER[e.tone]}`,
                    }}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="truncate text-meta font-medium"
                      style={{ color: TONE_TEXT[e.tone] }}
                    >
                      {e.title}
                    </div>
                    {e.subtitle !== undefined && (
                      <div className="truncate text-label text-muted">
                        {e.subtitle}
                      </div>
                    )}
                  </div>
                  {e.end !== null && (
                    <div className="ml-2 shrink-0 text-right text-label text-muted tabular-nums">
                      {formatTimeRange(e.start, e.end)}
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function formatTimeRange(startIso: string, endIso: string): string {
  const fmt = (iso: string): string => {
    const d = new Date(iso);
    let h = d.getHours();
    const m = d.getMinutes();
    const period = h >= 12 ? "p" : "a";
    h = h % 12;
    if (h === 0) h = 12;
    return m === 0
      ? `${String(h)}${period}`
      : `${String(h)}:${String(m).padStart(2, "0")}${period}`;
  };
  return `${fmt(startIso)}–${fmt(endIso)}`;
}
