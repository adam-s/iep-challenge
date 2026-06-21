import { ArrowRightIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

// CareGapCard — outpatient panel-management adapter. Frames an
// obligation as "headline + optional detail + one verb pointing at the
// place to resolve it", rendered with a 3px status rail on the left.
// Lifted from prototypes/iep-case-management/src/components/primitives.
//
// Renders ≤ 3 per surface as a headline cluster above a denser row
// list. The action prop is required because the design vocabulary
// reads as a verb-attached affordance; a status with no verb is just
// a count, which the design forbids.

export type CareGapStatus = "ok" | "warning" | "overdue" | "info";

const STATUS_RAIL: Record<CareGapStatus, string> = {
  ok: "bg-status-ok-fg",
  warning: "bg-status-warning-fg",
  overdue: "bg-status-overdue-fg",
  info: "bg-status-info-fg",
};

const STATUS_FG: Record<CareGapStatus, string> = {
  ok: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  info: "text-status-info-fg",
};

export interface CareGapCardProps {
  /** Plain-language headline, e.g. "3 annual reviews due this month". */
  headline: React.ReactNode;
  /** Optional detail, e.g. "Oldest: Maya, due Apr 26". */
  detail?: React.ReactNode;
  status: CareGapStatus;
  /** The one verb + destination this card resolves to. */
  action: { label: string; href: string };
  className?: string;
}

export function CareGapCard({
  headline,
  detail,
  status,
  action,
  className,
}: CareGapCardProps) {
  return (
    <a
      href={action.href}
      data-insight-card
      className={cn(
        "group relative flex flex-col gap-2 overflow-hidden rounded-lg border border-border-hairline bg-bg-surface px-4 py-3 transition-colors hover:bg-bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute left-0 top-0 h-full w-[3px]",
          STATUS_RAIL[status],
        )}
      />
      <span className="text-title font-heading text-fg-default">
        {headline}
      </span>
      {detail ? (
        <span className="text-label text-fg-muted">{detail}</span>
      ) : null}
      <span
        className={cn(
          "mt-1 inline-flex items-center gap-1 text-label font-medium",
          STATUS_FG[status],
        )}
      >
        {action.label}
        <ArrowRightIcon
          className="size-3.5 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </span>
    </a>
  );
}
