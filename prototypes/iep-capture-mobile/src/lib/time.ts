// Date helpers. Centralized because the Postgres timestamp format the
// iep-assessment API emits (e.g. "2026-05-10 00:47:43.183+00") isn't valid
// ISO 8601 — Hermes' Date.parse returns NaN for it. Every consumer of
// CaseloadStudent.lastLoggedAt + similar fields must parse via parseTs.

export function parseTs(s: string | null | undefined): number | null {
  if (!s) return null;
  const iso = s.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

export function formatRelative(input: string | null | undefined): string {
  const t = parseTs(input ?? null);
  if (!t) return "no data";
  const ms = Date.now() - t;
  if (ms < 0) return "just now";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  return `${d}d ago`;
}
