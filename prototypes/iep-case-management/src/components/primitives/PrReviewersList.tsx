"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export type ReviewerStatus =
  | "approved"
  | "changes_requested"
  | "pending"
  | "sent"
  | "acknowledged"
  | "failed";

export interface ReviewerRow {
  /** Display name. */
  name: string;
  /** Optional role/relationship label, e.g. "Math teacher", "Speech provider". */
  roleLabel?: string;
  status: ReviewerStatus;
  /** One-line elaboration: "Acknowledged Apr 3", "Sent Apr 3, no response". */
  detail?: string;
  /** Optional inline link action. Mutually exclusive with `actionNode`. */
  action?: { label: string; href: string };
  /**
   * Optional custom action component (e.g. a client-component button that
   * POSTs to an API). Takes precedence over `action`.
   */
  actionNode?: React.ReactNode;
  /** Optional row href — whole row becomes clickable when set. */
  href?: string;
}

export interface PrReviewersListProps {
  rows: ReviewerRow[];
  /** Heading shown above the list. */
  heading?: string;
  /** Optional batch action when there are multiple pending recipients. */
  batchAction?: { label: string; href: string };
  /** Empty state copy. */
  emptyLabel?: string;
  className?: string;
}

const STATUS_LABEL: Record<ReviewerStatus, string> = {
  approved: "Approved",
  changes_requested: "Changes requested",
  pending: "Pending",
  sent: "Sent · awaiting ack",
  acknowledged: "Acknowledged",
  failed: "Delivery failed",
};
const STATUS_DOT: Record<ReviewerStatus, string> = {
  approved: "bg-status-ok",
  acknowledged: "bg-status-ok",
  changes_requested: "bg-status-warning",
  pending: "bg-status-info",
  sent: "bg-status-warning",
  failed: "bg-status-overdue",
};
const STATUS_FG: Record<ReviewerStatus, string> = {
  approved: "text-status-ok-fg",
  acknowledged: "text-status-ok-fg",
  changes_requested: "text-status-warning-fg",
  pending: "text-fg-muted",
  sent: "text-status-warning-fg",
  failed: "text-status-overdue-fg",
};

/**
 * PR reviewers list — GitHub PR-reviewers panel pattern. One dense row per
 * reviewer with status pill + inline action. Used on /ieps/[id]/notify
 * (acknowledgement queue) and /admin (signature queue).
 *
 * Severity is rare — the visual rests on the status dot + label, not on
 * row-level color washes. Keep batch actions visible only when ≥2 rows
 * share the same pending state.
 */
export function PrReviewersList({
  rows,
  heading = "Reviewers",
  batchAction,
  emptyLabel = "No one to notify.",
  className,
}: PrReviewersListProps) {
  const sorted = [...rows].sort(
    (a, b) => statusRank(a.status) - statusRank(b.status),
  );
  return (
    <section
      aria-label={heading}
      className={cn(
        "rounded-md border border-border-hairline bg-bg-surface",
        className,
      )}
    >
      <div className="flex items-baseline justify-between border-b border-border-hairline px-4 py-2.5">
        <h3 className="text-label uppercase tracking-wide text-fg-subtle">
          {heading}
        </h3>
        {batchAction ? (
          <Link
            href={batchAction.href}
            className="text-label font-medium text-status-info-fg hover:underline"
          >
            {batchAction.label}
          </Link>
        ) : null}
      </div>
      {sorted.length === 0 ? (
        <p className="px-4 py-4 text-label text-fg-muted">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {sorted.map((r, i) => {
            const Body = (
              <div className="flex items-center gap-3 px-4 py-3">
                <span
                  aria-hidden
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    STATUS_DOT[r.status],
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-medium text-fg-default">
                    {r.name}
                  </p>
                  <p className="truncate text-label text-fg-muted">
                    {[r.roleLabel, r.detail].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 text-label font-medium",
                    STATUS_FG[r.status],
                  )}
                >
                  {STATUS_LABEL[r.status]}
                </span>
                {r.actionNode ? (
                  <span
                    className="shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {r.actionNode}
                  </span>
                ) : r.action ? (
                  <Link
                    href={r.action.href}
                    className="shrink-0 text-label font-medium text-status-info-fg hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {r.action.label}
                  </Link>
                ) : null}
              </div>
            );
            const key = `${r.name}-${i}`;
            return (
              <li key={key} className="hover:bg-bg-surface-muted">
                {r.href ? (
                  <Link
                    href={r.href}
                    className="block focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring-focus"
                  >
                    {Body}
                  </Link>
                ) : (
                  Body
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function statusRank(s: ReviewerStatus): number {
  // Most-actionable first.
  switch (s) {
    case "failed":
      return 0;
    case "changes_requested":
      return 1;
    case "pending":
      return 2;
    case "sent":
      return 3;
    case "acknowledged":
      return 4;
    case "approved":
      return 5;
  }
}
