import { Badge as ThemeBadge } from "@radix-ui/themes";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/cn";

// Thin adapter over Radix Themes <Badge>. The `intent` prop maps to a
// Themes color so semantic meaning (success / warning / destructive)
// stays consistent across every surface.

const INTENT_TO_COLOR: Record<
  NonNullable<VariantProps<typeof badgeVariants>["intent"]>,
  React.ComponentProps<typeof ThemeBadge>["color"]
> = {
  neutral: "gray",
  success: "green",
  destructive: "red",
  muted: "gray",
  warning: "amber",
};

const INTENT_TO_VARIANT: Record<
  NonNullable<VariantProps<typeof badgeVariants>["intent"]>,
  React.ComponentProps<typeof ThemeBadge>["variant"]
> = {
  neutral: "soft",
  success: "soft",
  destructive: "soft",
  muted: "outline",
  warning: "soft",
};

const badgeVariants = cva("", {
  variants: {
    intent: {
      neutral: "",
      success: "",
      destructive: "",
      muted: "",
      warning: "",
    },
  },
  defaultVariants: { intent: "neutral" },
});

export interface BadgeProps
  extends Omit<React.ComponentProps<typeof ThemeBadge>, "color" | "variant">,
    VariantProps<typeof badgeVariants> {}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, intent = "neutral", ...props }, ref) => (
    <ThemeBadge
      ref={ref}
      color={INTENT_TO_COLOR[intent ?? "neutral"]}
      variant={INTENT_TO_VARIANT[intent ?? "neutral"]}
      className={cn(className)}
      {...props}
    />
  ),
);
Badge.displayName = "Badge";

export { badgeVariants };
