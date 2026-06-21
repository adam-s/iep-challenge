"use client";

/**
 * CalendarMonthView — 6 rows × 7 cells month grid.
 *
 * Each cell shows the date number and up to MAX_VISIBLE event
 * chips. Overflow shows "+N more" which expands a popover —
 * viewport-clamped and dismissible — listing every event on
 * that day with time + drill link.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@plugin/ui";
import { X } from "lucide-react";
import type { CalendarEvent } from "../apiRefs.js";
import {
  CALENDAR_BODY_HEIGHT,
  DAY_MS,
  TONE_BG,
  TONE_BORDER,
  TONE_TEXT,
} from "./calendarShared.js";

export interface CalendarMonthViewProps {
  /** Any date in the month to render. */
  readonly monthAnchor: string;
  readonly events: readonly CalendarEvent[];
  readonly now: string;
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_VISIBLE_PER_CELL = 3;

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${String(y)}-${m}-${day}`;
}

export function CalendarMonthView({
  monthAnchor,
  events,
  now,
}: CalendarMonthViewProps): ReactNode {
  const dayHref = (ymd: string): string =>
    `/calendar?view=day&day=${ymd}`;
  const anchor = new Date(monthAnchor);
  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  // Grid starts on the Sunday on/before the 1st of the month.
  const gridStart = new Date(monthStart);
  gridStart.setDate(gridStart.getDate() - gridStart.getDay());
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    cells.push(new Date(gridStart.getTime() + i * DAY_MS));
  }

  // Bucket events by ymd of their start (in local time).
  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const ymd = toYmd(new Date(e.start));
    const bucket = byDay.get(ymd) ?? [];
    bucket.push(e);
    byDay.set(ymd, bucket);
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  }

  const todayYmd = toYmd(new Date(now));

  // Single-scroll-container pattern (same as day/week views):
  // ONE element handles scroll so the header and the body can
  // never disagree on scrollbar gutter width. If a scrollbar
  // appears, it sits to the RIGHT of the entire scroller — the
  // header and body share the exact same column widths because
  // they're both inside the scroller. `scrollbar-gutter: stable`
  // reserves the gutter even when no scrollbar is needed, so
  // switching views doesn't shift columns by ~15px.
  return (
    <div
      data-calendar-month-view
      className="flex flex-col rounded-md border bg-surface overflow-hidden"
      style={{ borderColor: "var(--ui-hairline)", height: CALENDAR_BODY_HEIGHT }}
    >
      <div
        className="flex-1 overflow-auto"
        style={{ scrollbarGutter: "stable" }}
      >
        {/* Sticky weekday header — pinned to the top of the
            scroller, scrolls horizontally with the body (which
            is moot here since both are 100% width, but keeps
            the structural parity with day/week views). */}
        <div
          className="grid border-b"
          style={{
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            borderColor: "var(--ui-hairline)",
            background: "var(--ui-surface)",
            position: "sticky",
            top: 0,
            zIndex: 30,
          }}
        >
          {DAY_LABELS.map((d, i) => (
            <div
              key={d}
              className="px-2 py-2 text-label font-medium text-muted text-center"
              style={{
                borderRight:
                  i < DAY_LABELS.length - 1
                    ? "1px solid var(--ui-hairline-soft)"
                    : undefined,
              }}
            >
              {d}
            </div>
          ))}
        </div>

        {/* 6 × 7 grid — natural height; the OUTER scroller handles
            overflow if cells exceed the envelope. */}
        <div
          className="grid"
          style={{
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            gridTemplateRows: "repeat(6, minmax(96px, 1fr))",
            minHeight: "100%",
          }}
        >
        {cells.map((cellDate, i) => {
          const ymd = toYmd(cellDate);
          const isInMonth = cellDate.getMonth() === anchor.getMonth();
          const isToday = ymd === todayYmd;
          const dayEvents = byDay.get(ymd) ?? [];
          const visible = dayEvents.slice(0, MAX_VISIBLE_PER_CELL);
          const overflow = dayEvents.length - visible.length;
          const col = i % 7;
          const isLastCol = col === 6;
          return (
            <div
              key={ymd}
              className="relative border-b p-1.5 flex flex-col gap-1"
              style={{
                borderColor: "var(--ui-hairline)",
                borderRight: !isLastCol
                  ? "1px solid var(--ui-hairline-soft)"
                  : undefined,
                background: isInMonth
                  ? "var(--ui-surface)"
                  : "var(--ui-canvas-soft)",
              }}
              data-cell-ymd={ymd}
            >
              <div className="flex items-center justify-between">
                <Link
                  href={dayHref(ymd)}
                  className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full px-1.5 text-meta font-medium tabular-nums"
                  style={{
                    background: isToday ? "var(--ui-danger)" : "transparent",
                    color: isToday
                      ? "var(--ui-surface)"
                      : isInMonth
                        ? "var(--ui-ink)"
                        : "var(--ui-subtle)",
                  }}
                >
                  {cellDate.getDate()}
                </Link>
              </div>
              <div className="flex flex-col gap-0.5">
                {visible.map((e) => (
                  <Link
                    key={e.id}
                    href={e.drillRoute}
                    className="block truncate rounded px-1.5 py-0.5 text-label font-medium"
                    style={{
                      background: TONE_BG[e.tone],
                      color: TONE_TEXT[e.tone],
                      border: `1px solid ${TONE_BORDER[e.tone]}`,
                    }}
                  >
                    {e.title}
                  </Link>
                ))}
                {overflow > 0 && (
                  <MonthOverflowTrigger
                    overflowCount={overflow}
                    allEvents={dayEvents}
                    cellDate={cellDate}
                  />
                )}
              </div>
            </div>
          );
        })}
        </div>
      </div>
    </div>
  );
}

const POPOVER_WIDTH_PX = 320;
const POPOVER_MARGIN_PX = 8;

function MonthOverflowTrigger({
  overflowCount,
  allEvents,
  cellDate,
}: {
  overflowCount: number;
  allEvents: readonly CalendarEvent[];
  cellDate: Date;
}): ReactNode {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!open || triggerRef.current === null) {
      setPos(null);
      return;
    }
    const t = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const estHeight = Math.min(420, 80 + allEvents.length * 44);
    // Prefer right of the trigger.
    let left = t.right + POPOVER_MARGIN_PX;
    let top = t.top;
    if (left + POPOVER_WIDTH_PX + POPOVER_MARGIN_PX > vw) {
      left = t.left - POPOVER_WIDTH_PX - POPOVER_MARGIN_PX;
    }
    if (left < POPOVER_MARGIN_PX) {
      left = POPOVER_MARGIN_PX;
    }
    if (top + estHeight + POPOVER_MARGIN_PX > vh) {
      top = Math.max(POPOVER_MARGIN_PX, vh - estHeight - POPOVER_MARGIN_PX);
    }
    if (top < POPOVER_MARGIN_PX) top = POPOVER_MARGIN_PX;
    setPos({ top, left });
  }, [open, allEvents.length]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent): void => {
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
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKey);
    return (): void => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-label font-medium text-accent text-left px-1.5"
        data-overflow-button={String(overflowCount)}
        aria-haspopup="dialog"
        aria-expanded={open ? "true" : "false"}
      >
        + {String(overflowCount)} more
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
          aria-label={`Events on ${cellDate.toDateString()}`}
        >
          <header
            className="flex items-center justify-between border-b px-3 py-2"
            style={{ borderColor: "var(--ui-hairline)" }}
          >
            <div className="min-w-0">
              <div className="text-meta font-semibold text-ink">
                {cellDate.toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </div>
              <div className="text-label text-muted">
                {String(allEvents.length)} events
              </div>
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
          <ul
            className="max-h-[360px] overflow-y-auto"
            style={{ scrollbarGutter: "stable" }}
          >
            {allEvents.map((e, i) => (
              <li
                key={e.id}
                className={i > 0 ? "border-t" : ""}
                style={
                  i > 0
                    ? { borderColor: "var(--ui-hairline-soft)" }
                    : undefined
                }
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
