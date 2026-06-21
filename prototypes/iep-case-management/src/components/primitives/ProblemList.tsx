import { cn } from "@/lib/utils";

export type ProblemStatus = "ok" | "warning" | "overdue" | "info";

export interface ProblemListItem {
  /** Plain-language headline ("Annual review overdue", "Speech goal data 32d stale"). */
  headline: string;
  status: ProblemStatus;
  /** Optional one-line elaboration. */
  detail?: string;
}

export interface ProblemListProps {
  items: ProblemListItem[];
  /** Heading shown above the list. Default: "Active concerns". */
  heading?: string;
  /** Empty-state copy. Default: "Nothing active." */
  emptyLabel?: string;
  className?: string;
}

const STATUS_DOT: Record<ProblemStatus, string> = {
  ok: "bg-status-ok",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
  info: "bg-status-info",
};

/**
 * Problem list — universal EHR pattern. Short, prioritized list of active
 * concerns about an entity. Ordered by severity (overdue → warning → info →
 * ok). Read-only; not a queue. If a concern needs an action, the row links
 * out, but the list itself is summary.
 */
export function ProblemList({
  items,
  heading = "Active concerns",
  emptyLabel = "Nothing active.",
  className,
}: ProblemListProps) {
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
          {sorted.map((item, i) => (
            <li
              key={`${item.headline}-${i}`}
              className="flex items-start gap-2 px-3 py-2"
            >
              <span
                aria-hidden
                className={cn(
                  "mt-1.5 size-1.5 shrink-0 rounded-full",
                  STATUS_DOT[item.status],
                )}
              />
              <div className="min-w-0 flex-1 text-label">
                <p className="text-fg-default">{item.headline}</p>
                {item.detail ? (
                  <p className="text-fg-muted">{item.detail}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function statusRank(s: ProblemStatus): number {
  return s === "overdue" ? 0 : s === "warning" ? 1 : s === "info" ? 2 : 3;
}
