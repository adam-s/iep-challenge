/**
 * calendarShared.ts — utilities + tone tokens used by both
 * CalendarWeekView and CalendarDayView (and the upcoming
 * CalendarMonthView). Pulled out so the three views render
 * with identical color treatment and overlap math.
 */
import type { CalendarEvent } from "../apiRefs.js";

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Chrome dimensions — shared across Day / Week / Month views so
 * switching between them doesn't reflow the page. The body
 * height envelope is the same; what differs is how each view
 * fills it (Day/Week scroll vertically through a 24-hour grid,
 * Month divides the envelope into 6 rows × 7 columns).
 *
 * Day-column width is the visible-per-column minimum: at this
 * width the week view's 7 day columns total 64 + 7*140 = 1044px,
 * which fits without horizontal scrolling on any reasonable
 * laptop viewport.
 */
export const CALENDAR_BODY_HEIGHT = "calc(100vh - 280px)";
export const HOUR_PX = 72;
export const HOUR_GUTTER_PX = 64;
export const DAY_COLUMN_PX = 140;

export const TONE_BG: Record<CalendarEvent["tone"], string> = {
  neutral: "var(--ui-canvas-soft-2)",
  accent: "var(--ui-accent-soft)",
  warn: "var(--ui-warn-soft)",
  danger: "var(--ui-danger-soft)",
  success: "var(--ui-success-soft)",
};

export const TONE_BORDER: Record<CalendarEvent["tone"], string> = {
  neutral: "var(--ui-hairline)",
  accent: "var(--ui-accent-soft-border)",
  warn: "var(--ui-warn-soft-border)",
  danger: "var(--ui-danger-soft-border)",
  success: "var(--ui-success-soft-border)",
};

export const TONE_TEXT: Record<CalendarEvent["tone"], string> = {
  neutral: "var(--ui-ink)",
  accent: "var(--ui-accent)",
  warn: "var(--ui-warn-strong)",
  danger: "var(--ui-danger-strong)",
  success: "var(--ui-success-strong)",
};

export interface LayoutResult {
  readonly event: CalendarEvent;
  readonly lane: number;
  readonly totalLanes: number;
}

export interface OverflowCluster {
  /** Events that didn't fit within MAX_VISIBLE_LANES. */
  readonly events: readonly CalendarEvent[];
  /** Earliest start ms among the overflow events. Used to
   *  position the "+N more" pill at the right time slot. */
  readonly startMs: number;
  /** Cluster's total lane width (matches MAX_VISIBLE_LANES). */
  readonly totalLanes: number;
}

export interface TimedLayout {
  readonly visible: readonly LayoutResult[];
  readonly overflow: readonly OverflowCluster[];
}

/**
 * MAX_VISIBLE_LANES — when more than this many events overlap
 * in the same time slot, we collapse the overflow into a
 * "+N more" pill that opens a popover. Three keeps each
 * visible event at a readable width on standard day/week
 * column widths.
 */
const MAX_VISIBLE_LANES = 3;

/**
 * Greedy first-fit lane assignment. Overlapping events get
 * different lanes so they render side-by-side instead of
 * stacking. Beyond MAX_VISIBLE_LANES the overflow is
 * collected into per-cluster lists so the renderer can show
 * a "+N more" pill instead of crushing every event into an
 * unreadable sliver.
 */
export function layoutTimedEvents(
  events: readonly CalendarEvent[],
): TimedLayout {
  if (events.length === 0) return { visible: [], overflow: [] };
  const sorted = [...events].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  );
  const laneEnds: number[] = [];
  const visiblePlacement: Array<{ event: CalendarEvent; lane: number }> = [];
  const overflowEvents: CalendarEvent[] = [];
  for (const e of sorted) {
    const startMs = Date.parse(e.start);
    const endMs = e.end !== null ? Date.parse(e.end) : startMs + HOUR_MS;
    let lane = laneEnds.findIndex((end) => end <= startMs);
    if (lane === -1) {
      if (laneEnds.length >= MAX_VISIBLE_LANES) {
        overflowEvents.push(e);
        continue;
      }
      lane = laneEnds.length;
      laneEnds.push(endMs);
    } else {
      laneEnds[lane] = endMs;
    }
    visiblePlacement.push({ event: e, lane });
  }

  // Compute totalLanes per visible event (the visible cluster width).
  const visible: LayoutResult[] = visiblePlacement.map((p) => {
    const startMs = Date.parse(p.event.start);
    const endMs =
      p.event.end !== null ? Date.parse(p.event.end) : startMs + HOUR_MS;
    let totalLanes = 1;
    for (const other of visiblePlacement) {
      if (other.event.id === p.event.id) continue;
      const oStart = Date.parse(other.event.start);
      const oEnd =
        other.event.end !== null
          ? Date.parse(other.event.end)
          : oStart + HOUR_MS;
      if (oStart < endMs && oEnd > startMs) {
        totalLanes = Math.max(totalLanes, other.lane + 1, p.lane + 1);
      }
    }
    // If there are overflow events overlapping this slot, the
    // cluster's visible width is MAX_VISIBLE_LANES - 1 (the last
    // lane is reserved for the "+ more" pill).
    const hasOverflowAtThisSlot = overflowEvents.some((oe) => {
      const oStart = Date.parse(oe.start);
      const oEnd =
        oe.end !== null ? Date.parse(oe.end) : oStart + HOUR_MS;
      return oStart < endMs && oEnd > startMs;
    });
    if (hasOverflowAtThisSlot) {
      totalLanes = Math.max(totalLanes, MAX_VISIBLE_LANES);
    }
    return { event: p.event, lane: p.lane, totalLanes };
  });

  // Group overflow events into clusters by overlap; each
  // cluster gets ONE "+N more" pill.
  const overflowClusters: OverflowCluster[] = [];
  for (const e of overflowEvents) {
    const startMs = Date.parse(e.start);
    const endMs = e.end !== null ? Date.parse(e.end) : startMs + HOUR_MS;
    // Find an existing cluster whose span overlaps this event.
    const existing = overflowClusters.find((c) =>
      c.events.some((ce) => {
        const cStart = Date.parse(ce.start);
        const cEnd =
          ce.end !== null ? Date.parse(ce.end) : cStart + HOUR_MS;
        return cStart < endMs && cEnd > startMs;
      }),
    );
    if (existing !== undefined) {
      (existing.events as CalendarEvent[]).push(e);
    } else {
      overflowClusters.push({
        events: [e],
        startMs,
        totalLanes: MAX_VISIBLE_LANES,
      });
    }
  }

  return { visible, overflow: overflowClusters };
}

export const MAX_VISIBLE_LANES_EXPORTED = MAX_VISIBLE_LANES;
