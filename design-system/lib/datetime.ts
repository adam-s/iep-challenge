// datetime — the single source of truth for rendering dates and times.
//
// Every formatted date/time string in the app comes from here; no inline
// `toLocale*` at call sites (the `no-inline-datetime` gate enforces it). The
// point is parsimony + single-precedent: one small grammar, decided ONCE, so a
// date can never drift into "May 19" here and "May 19, 2025" there by accident.
//
// Conventions (fixed, not per-call):
//   • am/pm is lowercase and spaced — "2:40 pm". The marker carries little
//     information, so it stays quiet (honesty of weight).
//   • hour has no leading zero; minutes are 2-digit.
//   • the year is shown only when it differs from NOW's ("auto") — in-year dates
//     don't repeat the year; cross-year dates don't hide it.
//   • weekday, when asked for, is the short form — "Thu".
//   • relative time has ONE grammar: today / tomorrow / yesterday / in N days /
//     N days ago / in N weeks / N weeks ago. No "left" / "out" / "overdue"
//     synonyms — urgency framing belongs to the surface (e.g. DeadlinePill), not
//     to the value.

// Pinned "now" so the demo renders deterministically (Thu May 28 2026, mid-afternoon).
// The single source of "now" — calendar and relative dates both read it.
export const NOW = new Date(2026, 4, 28, 15, 30, 0);

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Parse a date-only "YYYY-MM-DD" as LOCAL midnight — `new Date("2025-09-04")`
// reads it as UTC and shifts a day in western zones. Full datetimes pass through.
function parse(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(iso);
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export type DateOpts = {
  // "day" → "May 19"; "month" → "May 2026" (a bare month is ambiguous, so month
  // precision always carries the year).
  precision?: "day" | "month";
  year?: "auto" | "always" | "never";
  weekday?: boolean;
};

/** "2:40 pm" */
export function formatTime(iso: string): string {
  const d = parse(iso);
  const min = d.getMinutes();
  const period = d.getHours() >= 12 ? "pm" : "am";
  const h = d.getHours() % 12 || 12;
  return `${h}:${String(min).padStart(2, "0")} ${period}`;
}

/** "May 19" · "May 19, 2025" · "May 2026" · "Thu, May 19" */
export function formatDate(iso: string, opts: DateOpts = {}): string {
  const { precision = "day", year = "auto", weekday = false } = opts;
  const d = parse(iso);
  const month = MONTHS[d.getMonth()];
  if (precision === "month") return `${month} ${d.getFullYear()}`;
  const showYear = year === "always" || (year === "auto" && d.getFullYear() !== NOW.getFullYear());
  const core = showYear ? `${month} ${d.getDate()}, ${d.getFullYear()}` : `${month} ${d.getDate()}`;
  return weekday ? `${WEEKDAYS[d.getDay()]}, ${core}` : core;
}

/** "May 19 · 2:40 pm" · "Thu, May 19 · 2:40 pm" */
export function formatDateTime(iso: string, opts: DateOpts = {}): string {
  return `${formatDate(iso, opts)} · ${formatTime(iso)}`;
}

/** "today" · "tomorrow" · "yesterday" · "in 5 days" · "3 days ago" · "in 2 weeks" */
export function formatRelative(iso: string): string {
  const days = Math.round(
    (startOfDay(parse(iso)).getTime() - startOfDay(NOW).getTime()) / 86_400_000,
  );
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  const n = Math.abs(days);
  if (n < 14) return days > 0 ? `in ${n} days` : `${n} days ago`;
  const w = Math.round(n / 7);
  return days > 0 ? `in ${w} weeks` : `${w} weeks ago`;
}
