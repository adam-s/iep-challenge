import { Button as ThemeButton } from "@radix-ui/themes";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/cn";

// Thin adapter over Radix Themes <Button>. Keeps the @iep/ui Button API
// stable (variant + size + asChild) so call sites don't churn, but
// renders via Themes so accent color, weight, depth, and focus rings
// come from the global <Theme> provider rather than hand-rolled CSS.

const buttonVariants = cva("", {
  variants: {
    variant: {
      default: "",
      destructive: "",
      outline: "",
      secondary: "",
      ghost: "",
      link: "",
    },
    size: {
      default: "",
      sm: "",
      lg: "",
      icon: "",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const VARIANT_TO_THEMES: Record<
  NonNullable<VariantProps<typeof buttonVariants>["variant"]>,
  {
    variant: React.ComponentProps<typeof ThemeButton>["variant"];
    color?: React.ComponentProps<typeof ThemeButton>["color"];
  }
> = {
  default: { variant: "solid" },
  destructive: { variant: "solid", color: "red" },
  outline: { variant: "outline" },
  secondary: { variant: "soft" },
  ghost: { variant: "ghost" },
  link: { variant: "ghost" },
};

const SIZE_TO_THEMES: Record<
  NonNullable<VariantProps<typeof buttonVariants>["size"]>,
  React.ComponentProps<typeof ThemeButton>["size"]
> = {
  default: "3",
  sm: "2",
  lg: "4",
  icon: "3",
};

export interface ButtonProps
  extends Omit<
      React.ComponentProps<typeof ThemeButton>,
      "color" | "size" | "variant"
    >,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const map = VARIANT_TO_THEMES[variant ?? "default"];
    const themeSize = SIZE_TO_THEMES[size ?? "default"];
    return (
      <ThemeButton
        ref={ref}
        size={themeSize}
        variant={map.variant}
        color={map.color}
        className={cn(className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
