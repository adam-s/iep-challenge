import { cn } from "@/lib/utils";

export type MeterStatus = "ok" | "warning" | "overdue";

const FILL: Record<MeterStatus, string> = {
  ok: "bg-primary",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
};

// MeterBar — a value-against-cap bar (e.g. weekly service minutes vs. caseload
// cap). Fill color derives from thresholds unless an explicit status is passed:
// over cap → overdue (red), ≥90% → warning (amber), else accent (indigo).
export function MeterBar({
  value,
  max,
  status,
  className,
}: {
  value: number;
  max: number;
  status?: MeterStatus;
  className?: string;
}) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const resolved: MeterStatus =
    status ?? (value > max ? "overdue" : pct >= 90 ? "warning" : "ok");
  return (
    <div
      role="meter"
      aria-valuenow={value}
      aria-valuemax={max}
      aria-valuemin={0}
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
    >
      <div
        className={cn("h-full rounded-full", FILL[resolved])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
