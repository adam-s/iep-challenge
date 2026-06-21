import { cn } from "@/lib/utils";

export type TrendStatus = "ok" | "warning" | "overdue" | "info";

export interface TrendPoint {
  /** ISO timestamp the measurement was captured. */
  capturedAt: string;
  /**
   * Stored value (text). May be numeric ("78"), percent ("82%"), or rubric
   * ("3/5"). Rendered as-is; sparkline is drawn only when all points parse
   * as numbers.
   */
  value: string | null;
}

export interface VitalsTrendStripProps {
  /** Up to ~8 most recent points (oldest → newest left-to-right). */
  points: TrendPoint[];
  /** The goal target, shown to the right ("target: 85%"). */
  target?: string | null;
  /**
   * Days since the most recent measurement. Drives the right-edge status
   * pill (overdue >21d, warning 7-21d, ok ≤7d).
   */
  daysSinceLastCapture?: number | null;
  /** Status band derived in the engine layer; shown as a colored dot. */
  status?: TrendStatus;
  className?: string;
}

const STATUS_DOT: Record<TrendStatus, string> = {
  ok: "bg-status-ok",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
  info: "bg-status-info",
};

const STATUS_LABEL: Record<TrendStatus, string> = {
  ok: "On cadence",
  warning: "Due soon",
  overdue: "Overdue",
  info: "—",
};

/**
 * Parse a free-text measurement value to a number for sparkline rendering.
 * Returns null if non-numeric. Handles "82%", "3/5", "78" — all common
 * shapes in goal_measurements.value.
 */
export function tryNumber(v: string | null): number | null {
  if (v == null) return null;
  const cleaned = v.replace(/[%\s]/g, "");
  if (cleaned.includes("/")) {
    const [a, b] = cleaned.split("/").map(Number);
    return Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? a / b : null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Vitals trend strip — ICU + outpatient pattern. Compact horizontal
 * sparkline (when values parse as numbers) or sequence of value chips
 * (when they don't), with optional target overlay and a right-edge
 * status pill driven by capture cadence. One per goal; never more than
 * ~8 points so the strip stays narrow enough to live in a card.
 */
export function VitalsTrendStrip({
  points,
  target,
  daysSinceLastCapture,
  status = "info",
  className,
}: VitalsTrendStripProps) {
  if (points.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-md border border-border-hairline bg-bg-surface-sunk px-3 py-2",
          className,
        )}
      >
        <span className="text-label text-fg-muted">No measurements yet</span>
        {target ? (
          <span className="text-label text-fg-subtle">target: {target}</span>
        ) : null}
      </div>
    );
  }

  const numbers = points.map((p) => tryNumber(p.value));
  const allNumeric = numbers.every((n) => n !== null);
  const last = points[points.length - 1];
  const lastLabel =
    daysSinceLastCapture == null
      ? "—"
      : daysSinceLastCapture === 0
        ? "today"
        : `${daysSinceLastCapture}d ago`;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-md border border-border-hairline bg-bg-surface-sunk px-3 py-2",
        className,
      )}
    >
      {allNumeric ? (
        <Sparkline values={numbers as number[]} />
      ) : (
        <div className="flex items-center gap-1">
          {points.slice(-5).map((p, i) => (
            <span
              key={`${p.capturedAt}-${i}`}
              className="rounded bg-bg-surface px-1.5 py-0.5 text-micro font-numeric text-fg-default"
            >
              {p.value ?? "—"}
            </span>
          ))}
        </div>
      )}
      <span className="font-numeric text-body font-medium text-fg-default">
        {last.value ?? "—"}
      </span>
      {target ? (
        <span className="text-label text-fg-subtle">target: {target}</span>
      ) : null}
      <span className="ml-auto inline-flex items-center gap-1.5 text-label text-fg-muted">
        <span
          aria-hidden
          className={cn("size-1.5 rounded-full", STATUS_DOT[status])}
        />
        <span className="font-numeric">{lastLabel}</span>
        <span className="hidden md:inline">· {STATUS_LABEL[status]}</span>
      </span>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return (
      <span className="font-numeric text-label text-fg-muted">
        {values[0]?.toFixed(0) ?? "—"}
      </span>
    );
  }
  const w = 64;
  const h = 20;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  // Last point styled prominently; the line itself uses fg-default for
  // readable contrast on the sunk surface (fg-muted was ~3.5:1 against
  // bg-surface-sunk — borderline for a hairline stroke).
  const lastX = (w * (values.length - 1)) / (values.length - 1);
  const lastY = h - ((values[values.length - 1] - min) / span) * h;
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="text-fg-default"
      aria-hidden
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="2" fill="currentColor" />
    </svg>
  );
}
