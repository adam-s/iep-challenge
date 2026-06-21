// Date/time formatting + urgency→badge-intent helpers shared by every
// queue and case-file in apps/web. Promoted from many duplicate
// `function fmtDate(...)` + `urgencyIntent(...)` helpers per the
// design-consistency rule "second caller triggers a shared component"
// (CLAUDE.md + architecture.md).
//
// Inputs accept Date or YYYY-MM-DD strings; nullish renders the em-dash
// placeholder consistent with Field's empty state.

export function formatShortDate(
  d: string | Date | null | undefined,
): string {
  if (!d) return "—";
  const v = typeof d === "string" ? new Date(`${d}T00:00:00Z`) : d;
  return v.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDayMonth(
  d: string | Date | null | undefined,
): string {
  if (!d) return "—";
  const v = typeof d === "string" ? new Date(`${d}T00:00:00Z`) : d;
  return v.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatDateTime(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Maps an urgency band (overdue / warning / info) onto the Badge
// intent vocabulary. Two near-twin helpers were drifting across
// discipline + evaluations rooms; this is the canonical mapping.
export type UrgencyBadgeBand = "overdue" | "warning" | "info";
export type UrgencyBadgeIntent =
  | "destructive"
  | "warning"
  | "neutral";

export function urgencyBadgeIntent(band: UrgencyBadgeBand): UrgencyBadgeIntent {
  if (band === "overdue") return "destructive";
  if (band === "warning") return "warning";
  return "neutral";
}
