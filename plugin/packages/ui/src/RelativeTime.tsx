/**
 * RelativeTime — server-component-safe relative timestamp.
 *
 * Iter 41 (polish list §C2). The app today renders timestamps in
 * mixed formats — some "5/23/2026, 8:33:46 AM" (locale string,
 * verbose, hard to scan), some "3d ago" (relative, friendly but
 * loses precision), some "Scheduled 5/24/2026" (date-only). This
 * primitive picks a sensible default per recency + always exposes
 * the full absolute timestamp via title (hover) so precision is
 * never lost.
 *
 * Output rules:
 *   < 45s        → "just now"
 *   < 60m        → "12m ago"
 *   < 24h        → "3h ago"
 *   < 7d         → "2d ago"
 *   < same year  → "May 21"
 *   else         → "May 21, 2025"
 *
 * Negative diffs (future timestamps) flip to "in 3h", "in 2d", etc.
 *
 * Server-component-safe: pure function of the ISO string + `now`.
 * `now` defaults to `Date.now()` — passes a stable value when you
 * want deterministic snapshots.
 */
import type { ReactNode } from "react";

export interface RelativeTimeProps {
  /** ISO 8601 timestamp string. Invalid input renders the raw string. */
  readonly iso: string;
  /** Reference "now" for the diff calc. Defaults to Date.now(). */
  readonly now?: number;
  /** Optional: render style. "auto" picks per the recency rules
   *  above; "absolute" always shows the date+time. Default: auto. */
  readonly mode?: "auto" | "absolute";
  /** Optional className for the <time> element. */
  readonly className?: string;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

function formatAbsolute(d: Date, sameYear: boolean): string {
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

function formatAbsoluteWithTime(d: Date): string {
  return `${d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}, ${d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

export function formatRelative(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const diff = now - t;
  const abs = Math.abs(diff);
  const future = diff < 0;
  if (abs < 45_000) return "just now";
  if (abs < HOUR) {
    const m = Math.round(abs / MIN);
    return future ? `in ${String(m)}m` : `${String(m)}m ago`;
  }
  if (abs < DAY) {
    const h = Math.round(abs / HOUR);
    return future ? `in ${String(h)}h` : `${String(h)}h ago`;
  }
  if (abs < WEEK) {
    const d = Math.round(abs / DAY);
    return future ? `in ${String(d)}d` : `${String(d)}d ago`;
  }
  const d = new Date(t);
  const nowDate = new Date(now);
  return formatAbsolute(d, d.getFullYear() === nowDate.getFullYear());
}

export function RelativeTime(props: RelativeTimeProps): ReactNode {
  const t = Date.parse(props.iso);
  if (Number.isNaN(t)) return <>{props.iso}</>;
  const now = props.now ?? Date.now();
  const text =
    props.mode === "absolute"
      ? formatAbsoluteWithTime(new Date(t))
      : formatRelative(props.iso, now);
  const fullTitle = formatAbsoluteWithTime(new Date(t));
  return (
    <time
      dateTime={props.iso}
      title={fullTitle}
      {...(props.className !== undefined ? { className: props.className } : {})}
    >
      {text}
    </time>
  );
}
