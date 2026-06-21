import { cn } from "@/lib/utils";

export type DecisionRailStatus = "ok" | "warning" | "overdue" | "info";

export interface DecisionRailItem {
  label: string;
  value: string;
  status?: DecisionRailStatus;
}

const STATUS_DOT: Record<DecisionRailStatus, string> = {
  ok: "bg-status-ok",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
  info: "bg-status-info",
};

const STATUS_TEXT: Record<DecisionRailStatus, string> = {
  ok: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  info: "text-status-info-fg",
};

export function DecisionRail({
  title,
  status,
  items,
  children,
}: {
  title: string;
  status: DecisionRailStatus;
  items: DecisionRailItem[];
  children: React.ReactNode;
}) {
  return (
    <aside
      data-decision-rail
      data-admin-review-rail
      className="space-y-4 rounded-lg border border-border-hairline bg-bg-surface p-4 lg:sticky lg:top-4"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={cn("size-2 rounded-full", STATUS_DOT[status])}
          />
          <h2 className="text-title font-heading text-fg-default">{title}</h2>
        </div>
        <p className={cn("text-label font-medium", STATUS_TEXT[status])}>
          {statusLabel(status)}
        </p>
      </div>

      <dl className="space-y-2">
        {items.map((item) => (
          <div
            key={`${item.label}-${item.value}`}
            className="border-t border-border-hairline pt-2"
          >
            <dt className="text-label uppercase tracking-wide text-fg-subtle">
              {item.label}
            </dt>
            <dd
              className={cn(
                "mt-0.5 text-body text-fg-default",
                item.status ? STATUS_TEXT[item.status] : undefined,
              )}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="border-t border-border-hairline pt-4">{children}</div>
    </aside>
  );
}

function statusLabel(status: DecisionRailStatus): string {
  switch (status) {
    case "ok":
      return "Ready";
    case "warning":
      return "Needs review";
    case "overdue":
      return "Overdue";
    case "info":
      return "Queued";
  }
}
