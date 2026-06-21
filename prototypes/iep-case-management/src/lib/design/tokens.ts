/**
 * Design tokens — single source of truth, mirrored in globals.css.
 *
 * Use these named constants in TS rather than literal strings. Tailwind
 * utility classes generated from the @theme block in globals.css resolve
 * to the same CSS variables.
 */

export const STATUS = ["ok", "warning", "overdue", "info", "neutral"] as const;
export type Status = (typeof STATUS)[number];

/**
 * Tailwind class fragments by status. Compose with cn():
 *   cn("rounded-md px-2 py-1", statusSurface(status))
 */
export function statusSurface(s: Status): string {
  switch (s) {
    case "ok":
      return "bg-status-ok-surface text-status-ok-fg border-status-ok-border";
    case "warning":
      return "bg-status-warning-surface text-status-warning-fg border-status-warning-border";
    case "overdue":
      return "bg-status-overdue-surface text-status-overdue-fg border-status-overdue-border";
    case "info":
      return "bg-status-info-surface text-status-info-fg border-status-info-border";
    case "neutral":
      return "bg-muted text-muted-foreground border-border";
  }
}

export function statusSolid(s: Status): string {
  switch (s) {
    case "ok":
      return "text-status-ok";
    case "warning":
      return "text-status-warning";
    case "overdue":
      return "text-status-overdue";
    case "info":
      return "text-status-info";
    case "neutral":
      return "text-muted-foreground";
  }
}

export function statusForeground(s: Status): string {
  switch (s) {
    case "ok":
      return "text-status-ok-fg";
    case "warning":
      return "text-status-warning-fg";
    case "overdue":
      return "text-status-overdue-fg";
    case "info":
      return "text-status-info-fg";
    case "neutral":
      return "text-muted-foreground";
  }
}

/**
 * The 3px left-rail used on every row primitive (ObligationRow, table row).
 * Pair with `before:content-['']` and absolute positioning, or use the
 * `border-l-[3px]` form returned here directly on a flex parent.
 */
export function statusRail(s: Status): string {
  switch (s) {
    case "ok":
      return "border-l-[3px] border-status-ok";
    case "warning":
      return "border-l-[3px] border-status-warning";
    case "overdue":
      return "border-l-[3px] border-status-overdue";
    case "info":
      return "border-l-[3px] border-status-info";
    case "neutral":
      return "border-l-[3px] border-border-default";
  }
}

/**
 * The 1px ring/border used on cards (IndicatorCard, DisclosureCard). Cards
 * default to neutral and only show status border when overdue — the single
 * exception so a wall of cards doesn't read as a Christmas tree.
 */
export function statusBorder(s: Status): string {
  switch (s) {
    case "ok":
      return "border-status-ok-border";
    case "warning":
      return "border-status-warning-border";
    case "overdue":
      return "border-status-overdue-border";
    case "info":
      return "border-status-info-border";
    case "neutral":
      return "border-border-default";
  }
}

/**
 * Pick a background from the four-tier surface ladder.
 *   canvas   — the page background; default body color.
 *   surface  — cards, drawers, primary content surfaces.
 *   muted    — section dividers, table headers, status pills.
 *   sunk     — filter wells, empty regions, well-styled inputs.
 */
export type SurfaceLayer = "canvas" | "surface" | "muted" | "sunk";
export function surfaceLayer(layer: SurfaceLayer): string {
  switch (layer) {
    case "canvas":
      return "bg-bg-canvas";
    case "surface":
      return "bg-bg-surface";
    case "muted":
      return "bg-bg-surface-muted";
    case "sunk":
      return "bg-bg-surface-sunk";
  }
}

/**
 * The two-tier elevation ladder.
 *   0 — flat (rows, table cells). The default — most surfaces.
 *   1 — cards, queue rows in comfortable density, IndicatorCards.
 *   2 — drawers, popovers, sticky PageHeader on scroll.
 * Shadow never encodes status; color does that.
 */
export type Elevation = 0 | 1 | 2;
export function elevation(level: Elevation): string {
  switch (level) {
    case 0:
      return "shadow-elev-0";
    case 1:
      return "shadow-elev-1";
    case 2:
      return "shadow-elev-2";
  }
}

/**
 * Map a numeric "days remaining" against an obligation deadline to a status
 * band. Used by DeadlineChip and any deadline-bearing surface to keep urgency
 * coloring consistent across the product.
 *
 * Bands match the principles doc:
 *   overdue       ≤ 0 days remaining
 *   warning       1–10 days remaining (next ~2 school weeks)
 *   info          11–30 days
 *   ok            > 30 days
 */
export function urgencyBand(daysRemaining: number): Status {
  if (daysRemaining <= 0) return "overdue";
  if (daysRemaining <= 10) return "warning";
  if (daysRemaining <= 30) return "info";
  return "ok";
}

export const TYPE_SCALE = {
  micro: "text-micro",
  label: "text-label",
  body: "text-body",
  title: "text-title",
  hero: "text-hero",
} as const;

export const SPACE = {
  1: "0.25rem",
  2: "0.5rem",
  3: "0.75rem",
  4: "1rem",
  6: "1.5rem",
  8: "2rem",
  12: "3rem",
} as const;

export const MOTION = {
  quick: "duration-quick ease-motion",
  base: "duration-base ease-motion",
  deliberate: "duration-deliberate ease-motion",
} as const;
