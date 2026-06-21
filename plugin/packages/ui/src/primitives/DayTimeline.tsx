/**
 * DayTimeline — vertical day-view list of timed events (iter 79l).
 *
 * Salesforce Health Cloud day calendar idiom in our chrome: a thin
 * left gutter of time labels, then a vertical stack of event cards
 * with thin accent left bars (color-coded by tone). Each card is a
 * real `<a>` so clicking opens the underlying record.
 *
 *   8 AM    │
 *   9 AM    │ ┃ Annie K. — ARD
 *           │ ┃ 9:00 – 10:00 · 4 attendees
 *  10 AM    │
 *  11 AM    │ ┃ Marco R. — Re-eval
 *           │ ┃ 11:00 – 11:45 · 3 attendees
 *
 * Empty hours render as faint hairline rows; events span their
 * scheduled minutes proportionally. For a one-shot inbox-style
 * "what's on today" widget, density is set so 8AM–6PM fits in the
 * right rail at ~360px high.
 */
import type { ReactNode } from "react";
import { Link } from "../Link.js";

export interface DayTimelineEvent {
  readonly id: string;
  readonly href?: string;
  readonly startAt: string; // ISO timestamp
  readonly durationMinutes: number;
  readonly title: string;
  readonly subtitle?: string;
  readonly tone?: "accent" | "warn" | "danger" | "success" | "neutral";
}

export interface DayTimelineProps {
  readonly events: readonly DayTimelineEvent[];
  /** Earliest hour rendered (0–23). Default 8. */
  readonly fromHour?: number;
  /** Latest hour rendered exclusive (0–24). Default 18. */
  readonly toHour?: number;
  readonly emptyMessage?: string;
}

const HOUR_HEIGHT_PX = 36;
const GUTTER_WIDTH_PX = 56;

function toneStrong(tone: DayTimelineEvent["tone"]): string {
  switch (tone) {
    case "danger":
      return "var(--ui-danger)";
    case "warn":
      return "var(--ui-warn)";
    case "success":
      return "var(--ui-success)";
    case "neutral":
      return "var(--ui-subtle)";
    case "accent":
    default:
      return "var(--ui-accent)";
  }
}

function toneSoft(tone: DayTimelineEvent["tone"]): string {
  switch (tone) {
    case "danger":
      return "var(--ui-danger-soft)";
    case "warn":
      return "var(--ui-warn-soft)";
    case "success":
      return "var(--ui-success-soft)";
    case "neutral":
      return "var(--ui-canvas-soft-2)";
    case "accent":
    default:
      return "var(--ui-accent-soft)";
  }
}

function fmtHour(h: number): string {
  if (h === 0) return "12 AM";
  if (h < 12) return `${String(h)} AM`;
  if (h === 12) return "12 PM";
  return `${String(h - 12)} PM`;
}

function fmtClock(date: Date): string {
  let h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, "0");
  const am = h < 12 ? "AM" : "PM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${String(h)}:${m} ${am}`;
}

export function DayTimeline(props: DayTimelineProps): ReactNode {
  const fromHour = props.fromHour ?? 8;
  const toHour = props.toHour ?? 18;
  const hours: number[] = [];
  for (let h = fromHour; h < toHour; h++) hours.push(h);
  const totalHeight = (toHour - fromHour) * HOUR_HEIGHT_PX;

  if (props.events.length === 0 && props.emptyMessage !== undefined) {
    return (
      <p
        className="px-2 py-3"
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-meta)",
        }}
      >
        {props.emptyMessage}
      </p>
    );
  }

  return (
    <div
      data-day-timeline="true"
      className="relative w-full"
      style={{ height: totalHeight }}
    >
      {/* Hour rules + labels */}
      {hours.map((h, i) => (
        <div
          key={h}
          className="absolute left-0 right-0 flex items-start"
          style={{
            top: i * HOUR_HEIGHT_PX,
            height: HOUR_HEIGHT_PX,
            borderTop:
              i === 0
                ? "none"
                : "1px solid var(--ui-hairline-soft)",
          }}
        >
          <span
            className="shrink-0 pt-1 tabular-nums"
            style={{
              width: GUTTER_WIDTH_PX,
              fontSize: "var(--ui-text-label)",
              color: "var(--ui-subtle)",
              textAlign: "right",
              paddingRight: 8,
            }}
          >
            {fmtHour(h)}
          </span>
        </div>
      ))}

      {/* Event cards positioned absolutely */}
      {props.events.map((ev) => {
        const start = new Date(ev.startAt);
        if (Number.isNaN(start.getTime())) return null;
        const startMin = start.getHours() * 60 + start.getMinutes();
        const fromMin = fromHour * 60;
        const toMin = toHour * 60;
        if (startMin < fromMin || startMin >= toMin) return null;
        const offsetMin = startMin - fromMin;
        const top = (offsetMin / 60) * HOUR_HEIGHT_PX;
        const height = Math.max(
          24,
          (Math.min(ev.durationMinutes, toMin - startMin) / 60) *
            HOUR_HEIGHT_PX,
        );
        const end = new Date(start.getTime() + ev.durationMinutes * 60_000);
        const card = (
          <div
            className="h-full w-full rounded-[var(--ui-radius-md)] border px-2 py-1"
            style={{
              background: toneSoft(ev.tone),
              borderColor: toneStrong(ev.tone),
              borderLeftWidth: 3,
              color: "var(--ui-ink)",
              overflow: "hidden",
            }}
          >
            <div
              className="truncate"
              style={{
                fontSize: "var(--ui-text-body)",
                fontWeight: 600,
                lineHeight: "var(--ui-text-body-leading)",
              }}
            >
              {ev.title}
            </div>
            <div
              className="truncate"
              style={{
                fontSize: "var(--ui-text-meta)",
                color: "var(--ui-muted)",
                lineHeight: "var(--ui-text-meta-leading)",
              }}
            >
              {fmtClock(start)} – {fmtClock(end)}
              {ev.subtitle !== undefined && ` · ${ev.subtitle}`}
            </div>
          </div>
        );
        return (
          <div
            key={ev.id}
            data-day-event={ev.id}
            className="absolute"
            style={{
              top,
              height,
              left: GUTTER_WIDTH_PX,
              right: 4,
            }}
          >
            {ev.href !== undefined ? (
              <Link
                href={ev.href}
                className="block h-full no-underline"
              >
                {card}
              </Link>
            ) : (
              card
            )}
          </div>
        );
      })}
    </div>
  );
}
