/**
 * Date / time formatters shared across the app.
 *
 * Two scopes:
 *   - ISO formats — `fmtIsoDate`, `fmtIsoTime` — for monospace cells,
 *     filenames, audit records (locale-independent).
 *   - Human formats — `fmtHumanDate`, `fmtRelativeDay` — for prose
 *     and human-facing UI.
 *
 * Per-page `formatX`/`fmtX` helpers get deleted on sight (audit
 * convention #2). For `number + CriterionType → label`, use
 * `formatScore` from `./score.ts`.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export function fmtIsoDate(d: Date | number): string {
  const dt = typeof d === "number" ? new Date(d) : d;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function fmtIsoTime(d: Date | number): string {
  const dt = typeof d === "number" ? new Date(d) : d;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function fmtHumanDate(d: Date | number): string {
  const dt = typeof d === "number" ? new Date(d) : d;
  return dt.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

/**
 * "today" / "yesterday" / "5d ago" — relative day counter from now.
 * Returns "—" when input is undefined / null so callers don't need
 * to guard.
 */
export function fmtRelativeDay(d: Date | number | null | undefined): string {
  if (d === null || d === undefined) return "—";
  const ms = typeof d === "number" ? d : d.getTime();
  const days = Math.floor((Date.now() - ms) / DAY_MS);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}
