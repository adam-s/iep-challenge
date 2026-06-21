import * as React from "react";
import { cn } from "../../lib/cn";

// ActionPair pins the spacing + alignment for "primary + secondary"
// button pairs that show up at the bottom of forms, the right side of
// cards, and the end of every confirmation flow. Named in
// docs/design/visual-contract.md as the only allowed way to compose
// multiple buttons; routes that hand-roll a `<div className="flex gap-2">`
// pair should switch to this.
//
// Default direction is row-reverse so the primary action lands on the
// far right (a `<Button>` placed first in the children list ends up on
// the right). Set `align="start"` for left-anchored pairs (toolbars,
// dense filter strips).

export interface ActionPairProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: "start" | "end";
}

export const ActionPair = React.forwardRef<HTMLDivElement, ActionPairProps>(
  ({ className, align = "end", children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex items-center gap-3",
        align === "end" ? "flex-row-reverse justify-start" : "flex-row justify-start",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  ),
);
ActionPair.displayName = "ActionPair";
