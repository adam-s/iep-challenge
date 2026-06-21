/**
 * KeyValueRow — one inline key→value row with a CONSISTENT rhythm whether the
 * value is plain text or a chip (StatusPill / Badge / Pill). A fixed row height
 * + items-center means a taller chip never makes its row taller than a text row,
 * so a mixed list keeps an even vertical rhythm. Rows divide themselves with a
 * hairline; the last has none. Stack several inside any container:
 *
 *   <div>
 *     <KeyValueRow label="Status"><StatusPill tone="success">Active</StatusPill></KeyValueRow>
 *     <KeyValueRow label="Placement">Resource room</KeyValueRow>
 *   </div>
 *
 * (Distinct from FieldRow, which is the settings-row archetype — fixed label
 * column + trailing action. This is the record/detail display row.)
 */
import { type ReactNode } from "react";
import { cn } from "../lib/cn.js";

export function KeyValueRow(props: { readonly label: ReactNode; readonly children: ReactNode; readonly className?: string }) {
  return (
    <div
      data-component="key-value-row"
      className={cn("flex min-h-9 items-center justify-between gap-6 border-border [&:not(:last-child)]:border-b", props.className)}
    >
      <span className="text-body font-medium text-foreground">{props.label}</span>
      <span className="text-right text-body text-muted-foreground">{props.children}</span>
    </div>
  );
}
