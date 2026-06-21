import { ArrowRightIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

/**
 * RowFrame — the single visual implementation for every row in the app.
 * Lifted from prototypes/iep-case-management/src/components/primitives/RowFrame.tsx.
 *
 * Renders one shape, period. No `variant`, no outer border, no radius.
 * `RowList` owns frame chrome and dividers, so wrapping a row in `<li>`
 * cannot change how it looks.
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
 *   • time/state — fixed right column. Tabular figures when the value
 *                  contains digits (auto-detected) or `timeStateNumeric` is set.
 *   • action     — fixed-width verb column on the far right. The arrow lives
 *                  in its own column so verb-length never moves it.
 *
 * RowFrame always lives inside `RowList`.
 *
 * `linkComponent` lets the caller swap the anchor for a framework-aware
 * Link (e.g. `next/link`). Without it the row renders a plain `<a>` —
 * works everywhere, no client-side soft navigation.
 */

export type RowStatus = "ok" | "warning" | "overdue" | "info" | "neutral";

// The contract tokens in apps/ only expose -surface/-fg/-border per
// status. The -fg color is the saturated hue suitable for a 3px rail
// and a 10px dot.
const HUE: Record<RowStatus, string> = {
  overdue: "bg-status-overdue-fg",
  warning: "bg-status-warning-fg",
  info: "bg-status-info-fg",
  ok: "bg-status-ok-fg",
  neutral: "bg-fg-subtle",
};

export type RowLinkComponent = React.ComponentType<{
  href: string;
  className?: string;
  children?: React.ReactNode;
  // Allow data-* and any extra props the wrapper anchor needs to keep.
  // We pass these through unchanged.
  [key: `data-${string}`]: string | undefined;
}>;

export interface RowFrameProps {
  status: RowStatus;
  subject: React.ReactNode;
  context?: React.ReactNode;
  timeState?: React.ReactNode;
  /** When true, render timeState with tabular figures. Use for absolute
   *  dates, deltas, percentages, counts. Leave false for natural-
   *  language strings like "Not scheduled" or "Today". */
  timeStateNumeric?: boolean;
  href: string;
  actionLabel?: string;
  className?: string;
  /** Inject a router-aware link (e.g. `next/link`). Defaults to `<a>`. */
  linkComponent?: RowLinkComponent;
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
  linkComponent,
}: RowFrameProps) {
  const hue = HUE[status];
  const numeric =
    timeStateNumeric ??
    (typeof timeState === "string" && /\d/.test(timeState));
  const LinkEl = (linkComponent ?? "a") as React.ElementType;
  return (
    <LinkEl
      href={href}
      data-row-frame=""
      data-status={status}
      className={cn(
        "group relative grid items-center gap-4 overflow-hidden bg-bg-surface pl-5 pr-4 py-3 transition-colors hover:bg-bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring-focus",
        "grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:gap-6",
        className,
      )}
    >
      <span
        aria-hidden
        data-row-rail
        className={cn("absolute left-0 top-0 h-full w-[3px]", hue)}
      />

      <span className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
        <span className="flex h-5 items-center">
          <span
            aria-hidden
            data-row-dot
            className={cn("size-2.5 rounded-full", hue)}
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

      <span
        data-row-time
        className={cn(
          "hidden shrink-0 text-label text-fg-muted sm:block",
          numeric && "[font-variant-numeric:tabular-nums]",
        )}
      >
        {timeState ?? null}
      </span>

      <span
        data-row-action
        className="text-right text-label font-medium text-fg-default underline-offset-4 decoration-fg-muted group-hover:underline"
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
    </LinkEl>
  );
}
