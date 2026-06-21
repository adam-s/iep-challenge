"use client";

import Link from "next/link";
import { ClockIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type OrderStatus = "info" | "warning" | "overdue";

export interface OrderItem {
  /** Plain-language headline ("Notice to Sofía Reyes — Spanish + English"). */
  headline: string;
  /** When the order was placed; rendered relative to now. */
  placedAt?: string | Date;
  /** One-line elaboration. */
  detail?: string;
  status: OrderStatus;
  /** Optional drill-in URL. The whole row becomes clickable when set. */
  href?: string;
  /** Optional secondary action (renders to the right). */
  action?: { label: string; href: string };
}

export interface OutstandingOrdersPanelProps {
  items: OrderItem[];
  /** Heading shown above the list. Default: "Outstanding". */
  heading?: string;
  /** Empty-state copy. Default: "Nothing pending." */
  emptyLabel?: string;
  className?: string;
}

const STATUS_DOT: Record<OrderStatus, string> = {
  info: "bg-status-info",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
};

/**
 * Outstanding orders panel — inpatient pattern. Renders work that's been
 * initiated but hasn't completed: notices delivered awaiting acknowledgement,
 * PWNs drafted awaiting signature, evaluations in progress. Each row carries
 * an absolute "placed" timestamp; the status comes from the engine layer.
 *
 * Distinct from ProblemList: that's concerns about the entity (read-only);
 * this is "things I asked for and haven't heard back."
 */
export function OutstandingOrdersPanel({
  items,
  heading = "Outstanding",
  emptyLabel = "Nothing pending.",
  className,
}: OutstandingOrdersPanelProps) {
  const sorted = [...items].sort(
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
      <h3 className="border-b border-border-hairline px-3 py-2 text-label uppercase tracking-wide text-fg-subtle">
        {heading}
      </h3>
      {sorted.length === 0 ? (
        <p className="px-3 py-3 text-label text-fg-muted">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {sorted.map((item, i) => {
            const Body = (
              <div className="flex items-start gap-2 px-3 py-2.5">
                <span
                  aria-hidden
                  className={cn(
                    "mt-1.5 size-1.5 shrink-0 rounded-full",
                    STATUS_DOT[item.status],
                  )}
                />
                <div className="min-w-0 flex-1 space-y-0.5 text-label">
                  <p className="text-fg-default">{item.headline}</p>
                  {item.detail ? (
                    <p className="text-fg-muted">{item.detail}</p>
                  ) : null}
                  {item.placedAt ? (
                    <p className="inline-flex items-center gap-1 text-fg-subtle">
                      <ClockIcon className="size-3" aria-hidden />
                      <span className="font-numeric">
                        {formatPlaced(item.placedAt)}
                      </span>
                    </p>
                  ) : null}
                </div>
                {item.action ? (
                  <Link
                    href={item.action.href}
                    className="shrink-0 self-start text-label font-medium text-status-info-fg hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {item.action.label}
                  </Link>
                ) : null}
              </div>
            );
            const key = `${item.headline}-${i}`;
            return (
              <li key={key} className="hover:bg-bg-surface-muted">
                {item.href ? (
                  <Link
                    href={item.href}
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

function statusRank(s: OrderStatus): number {
  return s === "overdue" ? 0 : s === "warning" ? 1 : 2;
}

function formatPlaced(when: string | Date): string {
  const d = typeof when === "string" ? new Date(when) : when;
  const ms = Date.now() - d.getTime();
  const days = Math.floor(ms / 86_400_000);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
