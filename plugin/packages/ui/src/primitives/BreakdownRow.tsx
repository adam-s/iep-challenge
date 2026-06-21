/**
 * BreakdownRow — right-rail label/count + progress bar (iter 79a).
 *
 * Merges StaffWorkspace's RolesBreakdownRow and StudentsWorkspace's
 * BreakdownRow by adopting the tone-supporting signature. Optional
 * tone colors the bar; default is accent.
 */
import type { ReactNode } from "react";
import type { BadgeTone } from "./Badge.js";

export interface BreakdownRowProps {
  readonly label: string;
  readonly count: number;
  readonly total: number;
  readonly tone?: BadgeTone;
}

export function BreakdownRow(props: BreakdownRowProps): ReactNode {
  const pct = props.total === 0 ? 0 : (props.count / props.total) * 100;
  return (
    <li data-breakdown-row>
      <div className="flex items-baseline justify-between">
        <span
          className="truncate"
          style={{
            color: "var(--ui-ink)",
            fontSize: "var(--ui-text-meta)",
          }}
        >
          {props.label}
        </span>
        <span
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-label)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {props.count}
        </span>
      </div>
      <div
        className="mt-1 h-1 w-full overflow-hidden"
        style={{
          background: "var(--ui-canvas-soft-2)",
          borderRadius: "var(--ui-radius-pill)",
        }}
      >
        <div
          className="h-full"
          style={{
            width: `${String(pct)}%`,
            background: toneToColor(props.tone),
          }}
        />
      </div>
    </li>
  );
}

function toneToColor(tone: BadgeTone | undefined): string {
  switch (tone) {
    case "success":
      return "var(--ui-success)";
    case "warn":
      return "var(--ui-warn)";
    case "danger":
      return "var(--ui-danger)";
    case "info":
      return "var(--ui-accent)";
    case "neutral":
      return "var(--ui-muted)";
    case "accent":
    default:
      return "var(--ui-accent)";
  }
}
