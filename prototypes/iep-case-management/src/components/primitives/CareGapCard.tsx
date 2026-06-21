import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type CareGapStatus = "ok" | "warning" | "overdue" | "info";

const STATUS_RAIL: Record<CareGapStatus, string> = {
  ok: "bg-status-ok",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
  info: "bg-status-info",
};

const STATUS_FG: Record<CareGapStatus, string> = {
  ok: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  info: "text-status-info-fg",
};

export interface CareGapCardProps {
  /** Plain-language headline, e.g. "3 annual reviews due this month". */
  headline: string;
  /** Optional detail, e.g. "Oldest: Maya, due Apr 26". */
  detail?: string;
  status: CareGapStatus;
  /** The one verb + destination this card resolves to. */
  action: { label: string; href: string };
  className?: string;
}

/**
 * Care-gap card — outpatient panel-management pattern.
 * Frames an obligation as "X due, last completed Y ago [Action]" + a verb,
 * not as a decorative count. Renders at most ~3 per surface as a headline
 * above a denser row list (track board, queue, etc.).
 */
export function CareGapCard({
  headline,
  detail,
  status,
  action,
  className,
}: CareGapCardProps) {
  return (
    <Link
      href={action.href}
      data-insight-card
      className={cn(
        "group relative flex flex-col gap-2 overflow-hidden rounded-lg border border-border-hairline bg-bg-surface px-4 py-3 transition-colors hover:bg-bg-surface-muted focus:outline-none focus:ring-2 focus:ring-ring-focus",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("absolute left-0 top-0 h-full w-[3px]", STATUS_RAIL[status])}
      />
      <span className="text-title font-heading text-fg-default">{headline}</span>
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
        <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
