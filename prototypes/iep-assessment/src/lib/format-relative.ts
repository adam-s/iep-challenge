// Relative-time formatter for the caseload "Last logged" column.
// Boundaries: <1m → "just now"; <60m → "Nm ago"; <24h → "Nh ago";
// <14d → "Nd ago"; otherwise the user-locale date.
//
// Lives here (not inline in caseload-table.tsx) so vitest can pin the
// boundary table with `vi.useFakeTimers()`. The 14-day cutoff matches
// `caseload-helpers.isStale`; if the two drift, a row will display
// "13d ago" while the stale tile claims it is also stale (or vice
// versa).

export function formatRelative(iso: string | null, nowMs?: number): string {
  if (!iso) return "—";
  const date = new Date(iso);
  const ms = (nowMs ?? Date.now()) - date.getTime();
  // Math.floor so a 30-second-old log reads "just now" (Math.round
  // would have promoted it to "1m ago"). Same logic for hour/day
  // boundaries — sub-unit spans round down, not toward the next bucket.
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  // toLocaleDateString uses the caller's timezone so a 9pm Pacific log
  // doesn't show as the next day. toISOString().slice(0,10) would shift.
  return date.toLocaleDateString();
}
