import * as React from "react";
import { cn } from "../../lib/cn";

// SectionLabel — the small uppercase-tracked label that introduces a
// region inside a Card (typically a `<section>` block). Surrogate
// appointment, §504 plan, and several print pages all hand-rolled the
// same `<Heading level={3} className="text-label uppercase tracking-wide
// text-fg-subtle">` pattern; promoting it here keeps the rhythm and
// type-scale aligned without a per-call className grab-bag.

export interface SectionLabelProps
  extends React.HTMLAttributes<HTMLHeadingElement> {
  // Default 3. Use 4 for nested groupings inside an already-labelled
  // section.
  as?: "h2" | "h3" | "h4";
}

export const SectionLabel = React.forwardRef<
  HTMLHeadingElement,
  SectionLabelProps
>(({ as: Tag = "h3", className, children, ...props }, ref) => {
  return (
    <Tag
      ref={ref}
      className={cn(
        "text-label font-medium uppercase tracking-wide text-fg-subtle",
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
});
SectionLabel.displayName = "SectionLabel";
