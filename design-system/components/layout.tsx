import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Column layouts for full-width pages. The PAGE is always full-width (no side
// margins, ever); these arrange its content INTO columns within that canvas.
// Each preset collapses to a single stacked column below `lg`. Column widths
// are token-driven (--nav-w / --rail-w) so a surface can tune them inline
// (e.g. className="[--rail-w:360px]") without new presets.
//
// Add a preset only when a real surface needs an arrangement none of these
// cover — don't pre-build speculative templates.
const PRESETS = {
  // flexible main + fixed secondary rail (e.g. editor + live checks)
  "main-rail": "lg:grid-cols-[minmax(0,1fr)_var(--rail-w,20rem)]",
  // fixed nav/list + flexible main (e.g. a narrow list beside a tabbed detail)
  "rail-main": "lg:grid-cols-[var(--nav-w,16rem)_minmax(0,1fr)]",
  // two equal columns (e.g. before / after, source / preview)
  split: "lg:grid-cols-2",
  // nav + main + rail (e.g. section nav + content + context panel)
  "nav-main-rail":
    "lg:grid-cols-[var(--nav-w,14rem)_minmax(0,1fr)_var(--rail-w,20rem)]",
} as const;

export type ColumnsPreset = keyof typeof PRESETS;

export function Columns({
  preset = "main-rail",
  className,
  children,
}: {
  preset?: ColumnsPreset;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-columns={preset}
      className={cn("grid grid-cols-1 items-start gap-6", PRESETS[preset], className)}
    >
      {children}
    </div>
  );
}

// Rail — a secondary column that sticks below the topbar on large screens so it
// stays visible while the main column scrolls.
export function Rail({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside
      data-rail=""
      className={cn("space-y-4 lg:sticky lg:top-20 lg:self-start", className)}
    >
      {children}
    </aside>
  );
}

// Panes / Pane — a full-height, multi-column app surface (mail, chat) that fills
// the area below the topbar; each pane scrolls independently. Use INSTEAD of
// Page for inbox/thread-style surfaces. `cols` is a responsive grid-cols class
// (stacks to one column by default below the breakpoint it sets).
export function Panes({
  cols,
  className,
  children,
}: {
  cols: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-panes=""
      className={cn(
        "grid h-[calc(100svh-var(--topbar-h))] min-h-0 grid-cols-1",
        cols,
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Pane({
  border,
  className,
  children,
}: {
  border?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-pane=""
      className={cn(
        "flex min-h-0 min-w-0 flex-col overflow-y-auto",
        border && "border-r border-border",
        className,
      )}
    >
      {children}
    </div>
  );
}
