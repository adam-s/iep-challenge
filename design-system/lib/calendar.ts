// Calendar helpers — date math + greedy lane-packing for overlapping events.
// Lane algorithm lifted from the plugin/ calendar (calendarShared.layoutTimedEvents)
// and rewritten token-agnostic. Pure functions; the surface passes a fixed "now"
// so the demo render is deterministic.

export type CalendarTone = "accent" | "ok" | "warning" | "overdue" | "neutral";

export type CalendarEvent = {
  id: string;
  title: string;
  subtitle?: string;
  start: string; // ISO local
  end: string; // ISO local
  tone: CalendarTone;
};

// Visible window — business hours, so the week view fits without scrolling and
// snapshots are stable. (The plugin renders a full 24h scroller; this is the
// Outlook "working hours" framing.)
export const START_HOUR = 7;
export const END_HOUR = 20;
export const HOUR_PX = 60;
export const GRID_HEIGHT = (END_HOUR - START_HOUR) * HOUR_PX;

// Tone → token utility classes (fill / border / text). No raw hex.
export const EVENT_TONE: Record<CalendarTone, string> = {
  accent: "bg-surface-accent border-surface-accent-border text-primary",
  ok: "bg-status-ok-surface border-status-ok-border text-status-ok-fg",
  warning: "bg-status-warning-surface border-status-warning-border text-status-warning-fg",
  overdue: "bg-status-overdue-surface border-status-overdue-border text-status-overdue-fg",
  neutral: "bg-muted border-border text-foreground",
};

export function hourLabel(h: number): string {
  if (h === 0 || h === 24) return "12 am";
  if (h === 12) return "12 pm";
  return h > 12 ? `${h - 12} pm` : `${h} am`;
}

// Fractional hours since midnight for an ISO timestamp (local).
export function hoursSinceMidnight(iso: string): number {
  const d = new Date(iso);
  return d.getHours() + d.getMinutes() / 60;
}

// Pixel top/height for an event within the visible window.
export function eventBox(ev: CalendarEvent): { top: number; height: number } {
  const start = Math.max(START_HOUR, hoursSinceMidnight(ev.start));
  const end = Math.min(END_HOUR, hoursSinceMidnight(ev.end));
  const top = (start - START_HOUR) * HOUR_PX;
  const height = Math.max((end - start) * HOUR_PX, 22);
  return { top, height };
}

export type PlacedEvent = { event: CalendarEvent; lane: number; lanes: number };

// Greedy first-fit lane assignment so overlapping events render side-by-side.
export function packLanes(events: readonly CalendarEvent[]): PlacedEvent[] {
  const sorted = [...events].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const laneEnd: number[] = [];
  const placed: { event: CalendarEvent; lane: number }[] = [];
  for (const ev of sorted) {
    const s = Date.parse(ev.start);
    const e = Date.parse(ev.end);
    let lane = laneEnd.findIndex((end) => end <= s);
    if (lane === -1) {
      lane = laneEnd.length;
      laneEnd.push(e);
    } else {
      laneEnd[lane] = e;
    }
    placed.push({ event: ev, lane });
  }
  return placed.map((p) => {
    const s = Date.parse(p.event.start);
    const e = Date.parse(p.event.end);
    let lanes = 1;
    for (const o of placed) {
      if (o.event.id === p.event.id) continue;
      if (Date.parse(o.event.start) < e && Date.parse(o.event.end) > s) {
        lanes = Math.max(lanes, o.lane + 1, p.lane + 1);
      }
    }
    return { event: p.event, lane: p.lane, lanes };
  });
}

// Build a 6x7 month grid (Sunday-first) of day-numbers for a given year/month
// (0-indexed month), with which cells are in the current month.
export function monthGrid(year: number, month: number): { date: number; current: boolean }[] {
  const first = new Date(year, month, 1);
  const gridStart = new Date(first);
  gridStart.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return { date: d.getDate(), current: d.getMonth() === month };
  });
}
