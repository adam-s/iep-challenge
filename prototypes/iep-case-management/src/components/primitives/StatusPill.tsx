import { cn } from "@/lib/utils";

/**
 * Casefile UI — single status vocabulary.
 *
 * Every status badge in the app maps to one of five tones. This collapses
 * the ad-hoc mix of "overdue", "warning", "info", "ok", "queued", "needs
 * scheduling", "MDR pending", "delivered", "ready", "approved" into a
 * shared visual language so the same operational state reads the same
 * way on every page.
 *
 * Tone mapping:
 *   critical   → overdue, legally late, missing required action
 *   warning    → due soon, unscheduled, waiting, aging
 *   ready      → queued, draft complete, ready for review/signature
 *   passing    → complete, acknowledged, delivering, compliant
 *   neutral    → not applicable, no data, inactive, informational
 */
export type StatusPillTone =
  | "critical"
  | "warning"
  | "ready"
  | "passing"
  | "neutral";

const TONE_CLASS: Record<StatusPillTone, string> = {
  critical:
    "bg-status-overdue-surface text-status-overdue-fg border-status-overdue-border",
  warning:
    "bg-status-warning-surface text-status-warning-fg border-status-warning-border",
  ready:
    "bg-status-info-surface text-status-info-fg border-status-info-border",
  passing: "bg-status-ok-surface text-status-ok-fg border-status-ok-border",
  neutral: "bg-bg-surface-muted text-fg-muted border-border-hairline",
};

const DOT_CLASS: Record<StatusPillTone, string> = {
  critical: "bg-status-overdue",
  warning: "bg-status-warning",
  ready: "bg-status-info",
  passing: "bg-status-ok",
  neutral: "bg-fg-subtle",
};

export function StatusPill({
  tone,
  children,
  dot = false,
  className,
}: {
  tone: StatusPillTone;
  children: React.ReactNode;
  /** Show a small leading status dot. Use when the pill stands alone
   *  without a sibling icon. */
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      data-status-pill
      data-tone={tone}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-label font-medium",
        TONE_CLASS[tone],
        className,
      )}
    >
      {dot ? (
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", DOT_CLASS[tone])}
        />
      ) : null}
      {children}
    </span>
  );
}

/**
 * Map the existing four-state vocabulary (overdue / warning / info / ok)
 * that's already in widespread use into the StatusPillTone scale. Lets
 * us migrate incrementally without rewriting every status-bearing query.
 */
export function toneFromStatus(
  status: "overdue" | "warning" | "info" | "ok",
): StatusPillTone {
  switch (status) {
    case "overdue":
      return "critical";
    case "warning":
      return "warning";
    case "info":
      return "ready";
    case "ok":
      return "passing";
  }
}
