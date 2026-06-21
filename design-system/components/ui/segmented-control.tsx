import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// SegmentedControl — a mutually-exclusive MODE/SCOPE toggle over the SAME
// content: Day / Week / Month on the calendar, List / Board on a queue, All /
// Mine on a filter. The mental model is a radio group, not navigation: every
// option shows the same data through a different lens.
//
// This is the third and last tab-family idiom, and the boundaries are sharp:
//   • ViewTabs (underline)  — switch between different CONTENT sections of one
//     record (Plan / Evaluations / Services).
//   • RecordTabs (folder)   — the bar of OPEN records / saved views.
//   • SegmentedControl      — re-lens the SAME content (this file).
// Reach for ViewTabs when the panels hold different content; reach for this
// when they hold the same content arranged differently.
//
// Visual: a sunk track (bg-surface-sunk) with the active segment RAISED onto the
// card surface with a soft shadow — the same depth language as RecordTabs' active
// folder tab, so the three idioms read as one family. Label weight is constant
// across states (only background + ink change) so the active thumb never reflows.
//
// A segment is a link (`href`, Server-Component-safe) OR a button (`onClick`),
// mirroring ViewTabs. Don't pass `onClick` from a Server Component; render
// inside a "use client" parent for the onClick variant.
export type Segment = {
  id: string;
  label: string;
  icon?: LucideIcon;
  href?: string;
  onClick?: () => void;
};

export function SegmentedControl({
  segments,
  activeId,
  size = "default",
  iconOnly = false,
  className,
  "aria-label": ariaLabel,
}: {
  segments: readonly Segment[];
  activeId: string;
  size?: "default" | "sm";
  // Hide the text label, leaving only the icon (each segment then needs `icon`).
  // The label still drives the accessible name, so a11y is preserved.
  iconOnly?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-component="segmented-control"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg bg-surface-sunk p-0.5",
        className,
      )}
    >
      {segments.map((s) => (
        <SegmentItem
          key={s.id}
          segment={s}
          active={s.id === activeId}
          size={size}
          iconOnly={iconOnly}
        />
      ))}
    </div>
  );
}

function SegmentItem({
  segment,
  active,
  size,
  iconOnly,
}: {
  segment: Segment;
  active: boolean;
  size: "default" | "sm";
  iconOnly: boolean;
}) {
  const Icon = segment.icon;
  const className = cn(
    // Fixed heights (h-7 / h-6) rather than padding-driven, so the OUTER control
    // — segment height + the 2px track padding on each side — lands exactly on
    // the button scale: default = h-8 button, sm = h-7 button. A segmented
    // control lives in toolbars beside buttons, so the heights must agree.
    // font-medium on EVERY state — only bg + ink shift when the selection moves,
    // so the raised thumb keeps a constant width and never reflows.
    "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-label font-medium transition-colors",
    size === "sm" ? "h-6" : "h-7",
    iconOnly
      ? size === "sm"
        ? "w-6"
        : "w-7"
      : size === "sm"
        ? "px-2"
        : "px-3",
    active
      ? "bg-card text-foreground shadow-sm"
      : "text-muted-foreground hover:text-foreground",
  );
  const inner = (
    <>
      {Icon ? <Icon className="size-3.5" strokeWidth={2} /> : null}
      {iconOnly ? (
        <span className="sr-only">{segment.label}</span>
      ) : (
        <span>{segment.label}</span>
      )}
    </>
  );

  if (segment.href !== undefined) {
    return (
      <Link
        href={segment.href}
        aria-current={active ? "page" : undefined}
        aria-label={iconOnly ? segment.label : undefined}
        className={className}
      >
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={segment.onClick}
      aria-pressed={active}
      aria-label={iconOnly ? segment.label : undefined}
      className={className}
    >
      {inner}
    </button>
  );
}
