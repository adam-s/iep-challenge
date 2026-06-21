/**
 * Timestamp — a DOMAIN atom (ours). The ONE timestamp render: a semantic
 * `<time dateTime>` (machine-readable ISO) wrapping a human string, formatted via
 * native `Intl` — no library, no live-ticking web component (snapshot-stable). Two
 * forms: absolute ("May 30, 2026") and relative ("5 days ago" / "in 3 days"); the
 * relative form carries the absolute date in its `title` tooltip.
 *
 * Per the house rule, the atom owns COLOR only — size + weight inherit the
 * surrounding line, so the same Timestamp reads right in a dense feed and a header.
 */
import { cn } from "../lib/cn.js";

const MIN = 60_000;
const HR = 60 * MIN;
const DAY = 24 * HR;
const WK = 7 * DAY;
const MO = 30 * DAY;
const YR = 365 * DAY;

function toDate(value: Date | string): Date {
  if (typeof value !== "string") return value;
  // A date-only string (YYYY-MM-DD) means that CALENDAR day — parse it as local
  // midnight, not UTC (else `new Date("2026-05-20")` shifts back a day west of GMT).
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(value);
}

function formatAbsolute(d: Date): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(d);
}

function formatRelative(d: Date, now: Date): string {
  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  const diff = d.getTime() - now.getTime();
  const abs = Math.abs(diff);
  if (abs < HR) return rtf.format(Math.round(diff / MIN), "minute");
  if (abs < DAY) return rtf.format(Math.round(diff / HR), "hour");
  if (abs < WK) return rtf.format(Math.round(diff / DAY), "day");
  if (abs < MO) return rtf.format(Math.round(diff / WK), "week");
  if (abs < YR) return rtf.format(Math.round(diff / MO), "month");
  return rtf.format(Math.round(diff / YR), "year");
}

export function Timestamp(props: {
  readonly value: Date | string;
  /** Render relative to `now` ("5 days ago") instead of absolute ("May 30, 2026"). */
  readonly relative?: boolean;
  /** Reference point for the relative form; defaults to the current time. Pass a
   *  fixed value for deterministic renders (demos, snapshots). */
  readonly now?: Date;
  readonly tone?: "default" | "muted";
  readonly className?: string;
}) {
  const d = toDate(props.value);
  // Guard an unparseable value rather than throwing on toISOString().
  if (Number.isNaN(d.getTime())) {
    return <span className={cn("text-muted-foreground", props.className)}>{String(props.value)}</span>;
  }
  const absolute = formatAbsolute(d);
  const display = props.relative ? formatRelative(d, props.now ?? new Date()) : absolute;
  return (
    <time
      data-component="timestamp"
      dateTime={d.toISOString()}
      title={props.relative ? absolute : undefined}
      className={cn((props.tone ?? "muted") === "muted" ? "text-muted-foreground" : "text-foreground", props.className)}
    >
      {display}
    </time>
  );
}
