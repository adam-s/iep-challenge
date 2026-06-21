import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * RowFrame — the SINGLE visual implementation for every row in the app.
 *
 * Renders one shape, period. No `variant`. No outer border. No radius. No
 * border-b. The container (`RowList`) owns all frame chrome and all dividers,
 * so wrapping a row in `<li>` cannot change how it looks.
 *
 * Anatomy (locked, identical everywhere):
 *
 *   ● ──── Subject (Body, strong)              time/state (Caption)   Action  →
 *          context (Caption, muted)
 *
 *   • rail       — 3px left edge, on every row, in the status hue.
 *   • dot        — 10px, optically aligned to the subject baseline.
 *   • subject    — one line, Body, font-medium, fg-default.
 *   • context    — one line, Caption muted; absent line collapses naturally.
 *   • time/state — fixed right column. Proportional for prose; tabular when
 *                  the value contains digits (auto-detected) or
 *                  `timeStateNumeric` is set.
 *   • action     — fixed-width verb column on the far right. Verbs end at the
 *                  same right gutter; the arrow sits in a separate column so
 *                  it never moves.
 *
 * RowFrame ALWAYS goes inside `RowList`. The list owns: outer Panel chrome
 * (border + rounded corners + bg), dividers between rows, list semantics
 * (`<ul role="list">`). Routes wrap row content via:
 *
 *   <RowList>
 *     {items.map((item) => <RowFrame key={item.id} … />)}
 *   </RowList>
 */

export type RowStatus = "ok" | "warning" | "overdue" | "info" | "neutral";

const DOT: Record<RowStatus, string> = {
  overdue: "bg-status-overdue",
  warning: "bg-status-warning",
  info: "bg-status-info",
  ok: "bg-status-ok",
  neutral: "bg-fg-subtle",
};

// Every row draws a rail in the matching status hue (rail color always equals
// dot color). One chromatic vocabulary down the left edge of the list;
// severity reads through hue (red > amber > blue > green > gray), not through
// presence/absence.
const RAIL: Record<RowStatus, string> = {
  overdue: "bg-status-overdue",
  warning: "bg-status-warning",
  info: "bg-status-info",
  ok: "bg-status-ok",
  neutral: "bg-fg-subtle",
};

export interface RowFrameProps {
  status: RowStatus;
  subject: React.ReactNode;
  context?: React.ReactNode;
  timeState?: React.ReactNode;
  /** When true, render timeState with tabular figures (font-numeric). Use for
   *  absolute dates, deltas, percentages, counts. Leave false for natural-
   *  language strings like "Not scheduled" or "Today". */
  timeStateNumeric?: boolean;
  href: string;
  actionLabel?: string;
  className?: string;
}

export function RowFrame({
  status,
  subject,
  context,
  timeState,
  timeStateNumeric,
  href,
  actionLabel = "Open",
  className,
}: RowFrameProps) {
  const railClass = RAIL[status];
  const numeric =
    timeStateNumeric ??
    (typeof timeState === "string" && /\d/.test(timeState));
  return (
    <Link
      href={href}
      data-row-frame
      data-status={status}
      className={cn(
        // Row container — content only. No outer border, no radius, no
        // sibling-relative divider classes. The RowList container draws those.
        // `pl-5` reserves space for the 3px rail.
        "group relative grid items-center gap-4 overflow-hidden bg-bg-surface pl-5 pr-4 py-3 transition-colors hover:bg-bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring-focus",
        // Columns: [dot+subject/context] [time/state] [action verb] [arrow].
        "grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:gap-6",
        className,
      )}
    >
      <span
        aria-hidden
        data-row-rail
        className={cn("absolute left-0 top-0 h-full w-[3px]", railClass)}
      />

      {/* Slot 1: dot + subject/context stack. */}
      <span className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
        <span className="flex h-5 items-center">
          <span
            aria-hidden
            data-row-dot
            className={cn("size-2.5 rounded-full", DOT[status])}
          />
        </span>
        <span className="min-w-0">
          <span
            data-row-subject
            className="block truncate text-body font-medium leading-5 text-fg-default"
          >
            {subject}
          </span>
          {context ? (
            <span
              data-row-context
              className="mt-0.5 block truncate text-label leading-4 text-fg-muted"
            >
              {context}
            </span>
          ) : null}
        </span>
      </span>

      {/* Slot 2: time/state. */}
      <span
        data-row-time
        className={cn(
          "hidden shrink-0 text-label text-fg-muted sm:block",
          numeric && "font-numeric tabular-nums",
        )}
      >
        {timeState ?? null}
      </span>

      {/* Slot 3: action verb (right-aligned to the same gutter regardless of
          length); arrow lives in its own fixed column so it never moves. */}
      <span
        data-row-action
        className="text-right text-label font-medium text-fg-default group-hover:underline underline-offset-4 decoration-fg-muted"
      >
        {actionLabel}
      </span>
      <span
        data-row-action-arrow
        aria-hidden
        className="inline-flex shrink-0 items-center text-fg-default"
      >
        <ArrowRightIcon
          className="size-3.5 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </span>
    </Link>
  );
}
