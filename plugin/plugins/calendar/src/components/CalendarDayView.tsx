"use client";

/**
 * CalendarDayView — single-column 24-hour view for one day.
 *
 * Mirrors CalendarWeekView's anatomy exactly so switching views
 * doesn't reflow chrome:
 *   - same outer shell (rounded border + fixed height envelope)
 *   - same single-scroll-container pattern (sticky day header +
 *     sticky all-day strip + scrollable 24-hour grid below)
 *   - same gutter width, same row height, same now-marker shape
 *
 * Gutter labels align AT each hour line; the now-marker (red
 * line across the column + red HH:MM in gutter) pins to the
 * current time.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "@plugin/ui";
import type { CalendarEvent } from "../apiRefs.js";
import {
  CALENDAR_BODY_HEIGHT,
  HOUR_GUTTER_PX,
  HOUR_PX,
  HOUR_MS,
  MAX_VISIBLE_LANES_EXPORTED,
  TONE_BG,
  TONE_BORDER,
  TONE_TEXT,
  layoutTimedEvents,
} from "./calendarShared.js";
import { EventOverflowPill } from "./EventOverflowPopover.js";

export interface CalendarDayViewProps {
  /** ISO of the day to render (any time on that local day). */
  readonly dayStart: string;
  readonly events: readonly CalendarEvent[];
  readonly now: string;
}

export function CalendarDayView({
  dayStart,
  events,
  now,
}: CalendarDayViewProps): ReactNode {
  const dayStartMs = new Date(dayStart).setHours(0, 0, 0, 0);
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;
  const nowMs = Date.parse(now);
  const isToday =
    new Date(nowMs).toDateString() === new Date(dayStartMs).toDateString();

  const dayEvents = events.filter((e) => {
    const sMs = Date.parse(e.start);
    return sMs >= dayStartMs && sMs < dayEndMs;
  });
  const allDay = dayEvents.filter((e) => e.end === null);
  const timed = dayEvents.filter((e) => e.end !== null);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current === null) return;
    const nowHourFloat = (nowMs - new Date(nowMs).setHours(0, 0, 0, 0)) / HOUR_MS;
    scrollRef.current.scrollTop = Math.max(0, (nowHourFloat - 2) * HOUR_PX);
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

  const gridTemplate = `${String(HOUR_GUTTER_PX)}px 1fr`;

  return (
    <div
      data-calendar-day-view
      className="flex flex-col rounded-md border bg-surface overflow-hidden"
      style={{ borderColor: "var(--ui-hairline)", height: CALENDAR_BODY_HEIGHT }}
    >
      <div
        ref={scrollRef}
        className="overflow-auto flex-1"
        style={{ scrollbarGutter: "stable" }}
      >
        {/* Sticky day header — matches week view's header shape */}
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
          <div
            className="border-l px-3 py-2 text-meta"
            style={{
              borderColor: "var(--ui-hairline)",
              color: isToday ? "var(--ui-accent)" : "var(--ui-ink)",
              fontWeight: isToday ? 600 : 500,
            }}
          >
            <div>
              {new Date(dayStartMs).toLocaleDateString(undefined, { weekday: "long" })}
            </div>
            <div className="text-label text-muted">
              {new Date(dayStartMs).toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          </div>
        </div>

        {/* All-day strip — always rendered so chrome doesn't
            shift on/off based on event count */}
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
          <div
            className="border-l px-2 py-1 space-y-1 min-h-[28px]"
            style={{ borderColor: "var(--ui-hairline)" }}
          >
            {allDay.map((e) => (
              <Link
                key={e.id}
                href={e.drillRoute}
                className="block truncate rounded px-2 py-0.5 text-meta font-medium"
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
        </div>

        <div
          className="relative grid"
          style={{
            gridTemplateColumns: gridTemplate,
            height: 24 * HOUR_PX,
          }}
        >
          {/* Gutter */}
          <div
            className="relative border-r"
            style={{ borderColor: "var(--ui-hairline)" }}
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
            {isToday && (
              <div
                className="absolute right-1 -translate-y-1/2 rounded px-1 text-label font-semibold leading-none tabular-nums"
                style={{
                  top: ((nowMs - new Date(nowMs).setHours(0, 0, 0, 0)) / HOUR_MS) * HOUR_PX,
                  background: "var(--ui-danger)",
                  color: "var(--ui-surface)",
                }}
              >
                {formatNowLabel(nowMs)}
              </div>
            )}
          </div>

          {/* Day column */}
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <div
                key={h}
                className="absolute left-0 right-0 border-t"
                style={{
                  top: h * HOUR_PX,
                  borderColor: h % 6 === 0 ? "var(--ui-hairline)" : "var(--ui-hairline-soft)",
                }}
                aria-hidden
              />
            ))}

            {isToday && (
              <div
                className="absolute left-0 right-0 z-20 h-px"
                style={{
                  top: ((nowMs - new Date(nowMs).setHours(0, 0, 0, 0)) / HOUR_MS) * HOUR_PX,
                  background: "var(--ui-danger)",
                }}
                aria-hidden
              />
            )}

            {(() => {
              const layout = layoutTimedEvents(timed);
              return (
                <>
                  {layout.visible.map(({ event: e, lane, totalLanes }) => {
                    const sMs = Date.parse(e.start);
                    const eMs = e.end !== null ? Date.parse(e.end) : sMs + HOUR_MS;
                    const sHour = (sMs - dayStartMs) / HOUR_MS;
                    const trueDurHours = (eMs - sMs) / HOUR_MS;
                    const heightPx = Math.max(trueDurHours * HOUR_PX, 22);
                    const widthPct = 100 / totalLanes;
                    const durationMinutes = trueDurHours * 60;
                    const tier =
                      durationMinutes < 20
                        ? "xs"
                        : durationMinutes < 45
                          ? "sm"
                          : "lg";
                    const padding =
                      tier === "xs" ? "px-2 py-0.5" : "px-3 py-1.5";
                    return (
                      <div
                        key={e.id}
                        className="absolute z-10"
                        style={{
                          top: sHour * HOUR_PX,
                          height: heightPx,
                          left: `calc(${String(lane * widthPct)}% + 4px)`,
                          width: `calc(${String(widthPct)}% - 8px)`,
                        }}
                        data-event-id={e.id}
                        data-event-duration-min={String(
                          Math.round(durationMinutes),
                        )}
                      >
                        <Link
                          href={e.drillRoute}
                          className={`flex h-full flex-col gap-0.5 overflow-hidden rounded-md ${padding} text-meta`}
                          style={{
                            background: TONE_BG[e.tone],
                            color: TONE_TEXT[e.tone],
                            border: `1px solid ${TONE_BORDER[e.tone]}`,
                          }}
                        >
                          <span className="truncate font-semibold leading-tight">
                            {e.title}
                          </span>
                          {tier === "lg" && e.subtitle !== undefined && (
                            <span className="truncate text-label opacity-80">
                              {e.subtitle}
                            </span>
                          )}
                        </Link>
                      </div>
                    );
                  })}
                  {layout.overflow.map((cluster) => {
                    const sHour = (cluster.startMs - dayStartMs) / HOUR_MS;
                    const widthPct = 100 / MAX_VISIBLE_LANES_EXPORTED;
                    const overflowLane = MAX_VISIBLE_LANES_EXPORTED - 1;
                    return (
                      <div
                        key={`overflow:${String(cluster.startMs)}:${String(cluster.events.length)}`}
                        className="absolute z-20"
                        style={{
                          top: sHour * HOUR_PX,
                          height: Math.max(HOUR_PX * 0.6, 28),
                          left: `calc(${String(overflowLane * widthPct)}% + 4px)`,
                          width: `calc(${String(widthPct)}% - 8px)`,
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
        </div>
      </div>
    </div>
  );
}
