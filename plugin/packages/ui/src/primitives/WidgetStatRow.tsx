/**
 * WidgetStatRow — right-rail label / value row (iter 79a).
 *
 * The minimal stat row inside a WidgetCard. Label on the left,
 * tabular-nums value on the right. SummaryStat is the larger
 * standalone variant; this is for stacked stats inside a widget.
 */
import type { ReactNode } from "react";

export interface WidgetStatRowProps {
  readonly label: string;
  readonly value: string;
}

export function WidgetStatRow(props: WidgetStatRowProps): ReactNode {
  return (
    <li
      className="flex items-baseline justify-between gap-2"
      data-widget-stat-row
    >
      <span
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-meta)",
        }}
      >
        {props.label}
      </span>
      <span
        className="font-semibold"
        style={{
          color: "var(--ui-ink)",
          fontSize: "var(--ui-text-body)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {props.value}
      </span>
    </li>
  );
}
