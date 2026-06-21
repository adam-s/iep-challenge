/**
 * StatusDot — colored circle indicator (iter 77 step 2).
 *
 * Replaces the inline 7px colored span at AssignmentsPage.tsx:117-122
 * + every future place a "small dot signaling status" would appear
 * (left-rail list rows, table cells, presence indicators).
 *
 * Pulls dimension from --ui-status-dot-size (8px) and color from the
 * tone tokens. Pure visual primitive — no interactivity.
 *
 *   <StatusDot tone="success" />
 *   <StatusDot tone="warn" title="Missing teacher" />
 *
 * `title` becomes the native browser tooltip; recommended for any
 * dot whose color carries semantic meaning, so colorblind users can
 * still read the state.
 */
import type { HTMLAttributes, ReactNode } from "react";

export type StatusDotTone =
  | "neutral"
  | "accent"
  | "success"
  | "warn"
  | "danger"
  | "info";

export interface StatusDotProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "color"> {
  readonly tone: StatusDotTone;
}

const TONE_COLOR: Record<StatusDotTone, string> = {
  neutral: "var(--ui-muted)",
  accent: "var(--ui-accent)",
  success: "var(--ui-success-strong)",
  warn: "var(--ui-warn-strong)",
  danger: "var(--ui-danger-strong)",
  info: "var(--ui-data-strong)",
};

export function StatusDot(props: StatusDotProps): ReactNode {
  const { tone, className, style, ...rest } = props;
  return (
    <span
      aria-hidden
      className={["inline-block shrink-0", className]
        .filter(Boolean)
        .join(" ")}
      style={{
        width: "var(--ui-status-dot-size)",
        height: "var(--ui-status-dot-size)",
        borderRadius: "var(--ui-radius-pill)",
        background: TONE_COLOR[tone],
        ...style,
      }}
      {...rest}
    />
  );
}
