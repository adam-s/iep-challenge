import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/cn";

// Muted, bordered "tile" — the neutral sibling of `Callout`. Used for
// repeating option rows inside a form (checkbox-with-description,
// radio-with-description) and for inline notes blocks. Four hand-rolled
// callers in Block 8 promoted it to the workshop per the "second caller
// triggers a shared component" rule.
//
// `direction="column"` (default) is the standard checklist-item layout;
// `direction="row"` flips to flex-row items-start for the radio + label
// pattern.
//
// Visual tint is intentionally a notch quieter than Callout — Callout
// carries semantic status (warning/ok/info), Tile carries grouping.

const tileVariants = cva(
  "rounded-md border border-border-hairline bg-bg-muted/25 p-3 text-label",
  {
    variants: {
      direction: {
        column: "flex flex-col gap-2",
        row: "flex items-start gap-2",
      },
    },
    defaultVariants: { direction: "column" },
  },
);

export type TileDirection = NonNullable<
  VariantProps<typeof tileVariants>["direction"]
>;

export interface TileProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof tileVariants> {
  as?: "div" | "label" | "li";
}

export const Tile = React.forwardRef<HTMLDivElement, TileProps>(
  ({ className, direction, as = "div", ...props }, ref) => {
    const Component = as as React.ElementType;
    return (
      <Component
        ref={ref}
        className={cn(tileVariants({ direction }), className)}
        {...props}
      />
    );
  },
);
Tile.displayName = "Tile";

export { tileVariants };
