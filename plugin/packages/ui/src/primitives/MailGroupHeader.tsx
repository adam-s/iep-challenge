/**
 * MailGroupHeader — small uppercase subtle label between date-grouped
 * mail rows (Outlook: "Today", "Yesterday", "This week", "Last week",
 * "Older").
 *
 * Lives inside the middle pane between groups of MailRow.
 */
import type { ReactNode } from "react";

export interface MailGroupHeaderProps {
  readonly label: string;
  readonly count?: number;
}

export function MailGroupHeader(props: MailGroupHeaderProps): ReactNode {
  return (
    <div
      className="sticky top-0 z-[1] flex items-baseline justify-between px-4 py-2"
      style={{
        background: "var(--ui-canvas-soft)",
        borderBottom: "1px solid var(--ui-hairline-soft)",
        color: "var(--ui-muted)",
        fontSize: "var(--ui-text-label)",
        lineHeight: "var(--ui-text-label-leading)",
        letterSpacing: "var(--ui-tracking-eyebrow)",
        textTransform: "uppercase",
        fontWeight: 600,
      }}
      data-mail-group-header="true"
    >
      <span>{props.label}</span>
      {props.count !== undefined && (
        <span
          className="tabular-nums"
          style={{ color: "var(--ui-subtle)", fontWeight: 500 }}
        >
          {props.count}
        </span>
      )}
    </div>
  );
}
