"use client";

/**
 * CalendarWeekView — 7-column week view with 24-hour grid.
 *
 * The grid wraps in a vertically-scrollable container so all 24
 * hours are reachable (some plugin events — service-delivery
 * sessions, evening reschedules — can land outside the school
 * day). On first paint the container auto-scrolls to the
 * current hour so the user starts looking at "now", not midnight.
 *
 * The hour labels sit AT the gridlines (not centered in a row)
 * so an event ending at 10:00 reads as ending at the 10 AM
 * line — no visual overflow into the next row.
 *
 * Current-time line: a red horizontal line across the grid PLUS
 * a small red HH:MM label in the left gutter that pins to the
 * line. Both auto-update when the page re-renders.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "@plugin/ui";
import type { CalendarEvent } from "../apiRefs.js";
import {
  CALENDAR_BODY_HEIGHT,
  DAY_COLUMN_PX,
  DAY_MS,
  HOUR_GUTTER_PX,
  HOUR_MS,
  HOUR_PX,
  MAX_VISIBLE_LANES_EXPORTED,
  TONE_BG,
  TONE_BORDER,
  TONE_TEXT,
  layoutTimedEvents,
} from "./calendarShared.js";
import { EventOverflowPill } from "./EventOverflowPopover.js";

export interface CalendarWeekViewProps {
  readonly weekStart: string;
  readonly events: readonly CalendarEvent[];
  readonly now: string;
}

interface DayBucket {
  readonly dayIndex: number;
  readonly date: Date;
  readonly allDay: CalendarEvent[];
  readonly timed: CalendarEvent[];
}

function bucketEvents(
  weekStartMs: number,
  events: readonly CalendarEvent[],
): readonly DayBucket[] {
  const buckets: DayBucket[] = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(weekStartMs + i * DAY_MS);
    buckets.push({ dayIndex: i, date, allDay: [], timed: [] });
  }
  for (const e of events) {
    const startMs = Date.parse(e.start);
    if (Number.isNaN(startMs)) continue;
    const dayOffset = Math.floor((startMs - weekStartMs) / DAY_MS);
    if (dayOffset < 0 || dayOffset > 6) continue;
    const bucket = buckets[dayOffset];
    if (bucket === undefined) continue;
    if (e.end === null) bucket.allDay.push(e);
    else bucket.timed.push(e);
  }
  return buckets;
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const GRID_HEIGHT = 24 * HOUR_PX;

export function CalendarWeekView({
  weekStart,
  events,
  now,
}: CalendarWeekViewProps): ReactNode {
  const weekStartMs = Date.parse(weekStart);
  const nowMs = Date.parse(now);
  const buckets = bucketEvents(weekStartMs, events);
  const todayBucketIndex = buckets.findIndex(
    (b) => new Date(nowMs).toDateString() === b.date.toDateString(),
  );

  // Auto-scroll to "now" on first paint so the user lands looking
  // at the current part of the day, not midnight.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current === null) return;
    const nowHourFloat = (nowMs - new Date(nowMs).setHours(0, 0, 0, 0)) / HOUR_MS;
    // Land "now" roughly 1/3 down the viewport.
    const target = Math.max(0, (nowHourFloat - 2) * HOUR_PX);
    scrollRef.current.scrollTop = target;
  }, [nowMs]);

  const formatHour = (h: number): string => {
    if (h === 0) return "12 AM";
    if (h === 12) return "12 PM";
    return h > 12 ? `${String(h - 12)} PM` : `${String(h)} AM`;
  };

  const formatNowLabel = (ms: number): string => {
    const d = new Date(ms);
    let h = d.getHours();
    const m = d.getMinutes();
    const period = h >= 12 ? "PM" : "AM";
    h = h % 12;
    if (h === 0) h = 12;
    return `${String(h)}:${String(m).padStart(2, "0")} ${period}`;
  };

  // Single-scroll-container pattern: ONE element handles BOTH
  // axes so header + body always agree on x scroll position
  // (no JS RAF dance needed). The day-header strip uses
  // `position: sticky; top: 0` to stay pinned at the top of
  // the scroll container while the user scrolls vertically.
  // The horizontal scroll naturally moves header AND body
  // together because they're in the same scroller.
  const gridTemplate = `${String(HOUR_GUTTER_PX)}px repeat(7, minmax(${String(DAY_COLUMN_PX)}px, 1fr))`;
  const innerMinWidth = HOUR_GUTTER_PX + 7 * DAY_COLUMN_PX;

  return (
    <div
      data-calendar-week-view
      className="flex flex-col rounded-md border bg-surface overflow-hidden"
      style={{ borderColor: "var(--ui-hairline)", height: CALENDAR_BODY_HEIGHT }}
    >
      <div
        ref={scrollRef}
        className="overflow-auto flex-1"
        style={{ scrollbarGutter: "stable" }}
      >
        <div style={{ minWidth: innerMinWidth, position: "relative" }}>
          {/* Sticky day-header strip — pinned to top of scroller,
              naturally scrolls horizontally with the grid below. */}
          <div
            className="grid border-b"
            style={{
              gridTemplateColumns: gridTemplate,
              borderColor: "var(--ui-hairline)",
              background: "var(--ui-surface)",
              position: "sticky",
              top: 0,
              zIndex: 30,
            }}
          >
            <div className="px-2 py-2" aria-hidden />
            {buckets.map((b) => {
              const isToday = b.dayIndex === todayBucketIndex;
              return (
                <div
                  key={b.dayIndex}
                  className="border-l px-2 py-2 text-meta"
                  style={{
                    borderColor: "var(--ui-hairline)",
                    color: isToday ? "var(--ui-accent)" : "var(--ui-ink)",
                    fontWeight: isToday ? 600 : 500,
                  }}
                >
                  <div>{DAY_LABELS[b.dayIndex]}</div>
                  <div className="text-label text-muted">
                    {b.date.toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* All-day strip — also sticky just under the header */}
          {buckets.some((b) => b.allDay.length > 0) && (
            <div
              className="grid border-b"
              style={{
                gridTemplateColumns: gridTemplate,
                borderColor: "var(--ui-hairline)",
                background: "var(--ui-canvas-soft)",
                position: "sticky",
                top: 50,
                zIndex: 29,
              }}
            >
              <div className="px-2 py-1.5 text-label text-muted">All day</div>
              {buckets.map((b) => (
                <div
                  key={b.dayIndex}
                  className="border-l px-1.5 py-1 space-y-1 min-h-[28px]"
                  style={{ borderColor: "var(--ui-hairline)" }}
                >
                  {b.allDay.map((e) => (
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
                </div>
              ))}
            </div>
          )}

          {/* 24-hour grid body */}
          <div
            className="relative grid"
            style={{
              gridTemplateColumns: gridTemplate,
              height: GRID_HEIGHT,
            }}
          >
          {/* Hour gutter — labels absolutely positioned AT gridlines */}
          <div
            className="relative border-r"
            style={{
              borderColor: "var(--ui-hairline)",
            }}
            aria-hidden
          >
            {Array.from({ length: 24 }, (_, h) => (
              <div
                key={h}
                className="absolute right-2 -translate-y-1/2 text-label text-muted tabular-nums"
                style={{ top: h * HOUR_PX }}
              >
                {h === 0 ? "" : formatHour(h)}
              </div>
            ))}
            {/* Now marker in the gutter — pinned to the line */}
            {todayBucketIndex !== -1 &&
              (() => {
                const nowFloat =
                  (nowMs - new Date(nowMs).setHours(0, 0, 0, 0)) / HOUR_MS;
                if (nowFloat < 0 || nowFloat > 24) return null;
                return (
                  <div
                    className="absolute right-1 -translate-y-1/2 rounded px-1 text-label font-semibold leading-none tabular-nums"
                    style={{
                      top: nowFloat * HOUR_PX,
                      background: "var(--ui-danger)",
                      color: "var(--ui-surface)",
                    }}
                  >
                    {formatNowLabel(nowMs)}
                  </div>
                );
              })()}
          </div>

          {/* Day columns */}
          {buckets.map((b) => {
            const isToday = b.dayIndex === todayBucketIndex;
            return (
              <div
                key={b.dayIndex}
                className="relative border-l"
                style={{ borderColor: "var(--ui-hairline)" }}
              >
                {/* Hour gridlines */}
                {Array.from({ length: 24 }, (_, h) => (
                  <div
                    key={h}
                    className="absolute left-0 right-0 border-t"
                    style={{
                      top: h * HOUR_PX,
                      borderColor:
                        h % 6 === 0
                          ? "var(--ui-hairline)"
                          : "var(--ui-hairline-soft)",
                    }}
                    aria-hidden
                  />
                ))}

                {/* Now line — across today's column only */}
                {isToday &&
                  (() => {
                    const nowFloat =
                      (nowMs - new Date(nowMs).setHours(0, 0, 0, 0)) / HOUR_MS;
                    if (nowFloat < 0 || nowFloat > 24) return null;
                    return (
                      <div
                        className="absolute left-0 right-0 z-20 h-px"
                        style={{
                          top: nowFloat * HOUR_PX,
                          background: "var(--ui-danger)",
                        }}
                        aria-hidden
                      />
                    );
                  })()}

                {/* Timed events */}
                {(() => {
                  const layout = layoutTimedEvents(b.timed);
                  const dayStart00 = new Date(b.date).setHours(0, 0, 0, 0);
                  return (
                    <>
                      {layout.visible.map(({ event: e, lane, totalLanes }) => {
                        const sMs = Date.parse(e.start);
                        const eMs =
                          e.end !== null ? Date.parse(e.end) : sMs + HOUR_MS;
                        const sHour = (sMs - dayStart00) / HOUR_MS;
                        const trueDurHours = (eMs - sMs) / HOUR_MS;
                        const heightPx = Math.max(trueDurHours * HOUR_PX, 22);
                        const widthPct = 100 / totalLanes;
                        const durationMinutes = trueDurHours * 60;
                        return (
                          <div
                            key={e.id}
                            className="absolute z-10"
                            style={{
                              top: sHour * HOUR_PX,
                              height: heightPx,
                              left: `calc(${String(lane * widthPct)}% + 2px)`,
                              width: `calc(${String(widthPct)}% - 4px)`,
                            }}
                            data-event-id={e.id}
                            data-event-duration-min={String(
                              Math.round(durationMinutes),
                            )}
                          >
                            <EventBlock event={e} durationMinutes={durationMinutes} />
                          </div>
                        );
                      })}
                      {/* "+ N more" pill for overflowing event clusters */}
                      {layout.overflow.map((cluster) => {
                        const sHour = (cluster.startMs - dayStart00) / HOUR_MS;
                        const widthPct = 100 / MAX_VISIBLE_LANES_EXPORTED;
                        const overflowLane = MAX_VISIBLE_LANES_EXPORTED - 1;
                        return (
                          <div
                            key={`overflow:${String(cluster.startMs)}:${String(cluster.events.length)}`}
                            className="absolute z-20"
                            style={{
                              top: sHour * HOUR_PX,
                              height: Math.max(HOUR_PX * 0.6, 28),
                              left: `calc(${String(overflowLane * widthPct)}% + 2px)`,
                              width: `calc(${String(widthPct)}% - 4px)`,
                            }}
                            data-overflow-cluster-size={String(cluster.events.length)}
                          >
                            <EventOverflowPill events={cluster.events} />
                          </div>
                        );
                      })}
                    </>
                  );
                })()}
              </div>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
}

function EventBlock({
  event,
  durationMinutes,
}: {
  event: CalendarEvent;
  durationMinutes: number;
}): ReactNode {
  const tier = durationMinutes < 20 ? "xs" : durationMinutes < 45 ? "sm" : "lg";
  const padding = tier === "xs" ? "px-1.5 py-0" : "px-2 py-1";
  const gap = tier === "xs" ? "gap-0" : "gap-0.5";
  const titleClass =
    tier === "xs"
      ? "truncate text-label font-semibold leading-tight"
      : "truncate text-meta font-semibold leading-tight";
  return (
    <Link
      href={event.drillRoute}
      className={`flex h-full flex-col ${gap} overflow-hidden rounded-md ${padding}`}
      style={{
        background: TONE_BG[event.tone],
        color: TONE_TEXT[event.tone],
        border: `1px solid ${TONE_BORDER[event.tone]}`,
      }}
    >
      <span className={titleClass}>{event.title}</span>
      {tier === "lg" && event.subtitle !== undefined && (
        <span className="truncate text-label opacity-80">{event.subtitle}</span>
      )}
    </Link>
  );
}
