import * as React from "react";
import { cn } from "../../lib/cn";

/**
 * RowList — the single container for any list of `RowFrame` rows.
 * Lifted from prototypes/iep-case-management/src/components/primitives/RowList.tsx.
 *
 * Owns ONLY:
 *   • dividers between rows (`divide-y` on direct `<li>` children)
 *   • list semantics (`<ul role="list">`)
 *
 * Outer chrome (border, radius, background) is supplied by the
 * surrounding container — usually a `Card` with `p-0`. Keeping frame
 * off RowList prevents nested frames when a list lives inside a Card
 * and prevents the "rounded vs square bottom corner" inconsistency
 * between contexts. RowList wraps each child in an `<li>` automatically
 * so route code never authors list markup.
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
      className={cn("divide-y divide-border-hairline", className)}
    >
      {items.map((child, i) => {
        const key =
          React.isValidElement(child) && child.key != null ? child.key : i;
        return <li key={key}>{child}</li>;
      })}
    </ul>
  );
}
