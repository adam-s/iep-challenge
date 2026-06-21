import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * RowList — the SINGLE container for any list of `RowFrame` rows.
 *
 * Owns ONLY:
 *   • dividers between rows (`divide-y` on direct `<li>` children)
 *   • list semantics (`<ul role="list">`)
 *
 * Does NOT own outer chrome (border, radius, bg). The frame around a list is
 * always provided by the surrounding container — `Section` for grouped lists,
 * `Panel` for one-off lists. Keeping the frame off RowList prevents nested
 * frames when a list lives inside a Section/Card and prevents the
 * "rounded vs square bottom corner" inconsistency between contexts.
 *
 * Routes pass `RowFrame` (or any adapter — ActionRow, TrackBoardRow,
 * EntityLookupRow) as children. RowList wraps each child in a `<li>`
 * automatically so route code never authors list markup:
 *
 *   <Section title="Overdue" action={<Caption numeric>3</Caption>} bodyClassName="p-0">
 *     <RowList>
 *       {items.map((item) => <RowFrame key={item.id} … />)}
 *     </RowList>
 *   </Section>
 *
 *   <Panel className="overflow-hidden p-0">
 *     <RowList>
 *       {items.map((item) => <RowFrame key={item.id} … />)}
 *     </RowList>
 *   </Panel>
 */
export function RowList({
  children,
  className,
  ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <ul
      role="list"
      aria-label={ariaLabel}
      data-row-list
      className={cn(
        // Dividers between immediate children. `divide-y` works on direct
        // <li> children regardless of how the row content is wrapped inside.
        "divide-y divide-border-hairline",
        className,
      )}
    >
      {items.map((child, i) => {
        const key =
          React.isValidElement(child) && child.key != null ? child.key : i;
        return <li key={key}>{child}</li>;
      })}
    </ul>
  );
}
