import { Slot } from "@radix-ui/react-slot";
import { Card as ThemeCard, Flex, Heading as ThemeHeading, Text } from "@radix-ui/themes";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/cn";

// Thin adapter over Radix Themes <Card>. The @iep/ui Card sub-parts
// (CardHeader, CardTitle, CardDescription, CardContent, CardFooter)
// are layout slots that compose inside the Themes Card surface — we
// keep them so call sites don't churn. Themes owns the depth, border,
// hover/focus states; we own the internal layout rhythm.

const cardVariants = cva("", {
  variants: {
    interactive: { true: "", false: "" },
  },
  defaultVariants: { interactive: false },
});

export interface CardProps
  extends Omit<React.ComponentProps<typeof ThemeCard>, "size">,
    VariantProps<typeof cardVariants> {}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive, asChild, ...props }, ref) => (
    <ThemeCard
      ref={ref}
      size="3"
      variant="surface"
      asChild={asChild}
      className={cn(
        // Themes Card already brings shadow, border, radius. We add
        // interactive affordances when requested.
        interactive
          ? "cursor-pointer transition-shadow hover:shadow-md focus-within:shadow-md"
          : undefined,
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = "Card";

// CardHeader / CardTitle / CardDescription / CardContent / CardFooter
// are pure-layout primitives. They render plain <div>s with sensible
// padding so the Themes Card "size=3" inner padding plus our slot
// rhythm composes cleanly. Use them like the old shadcn Card.
export const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <Flex
    ref={ref}
    direction="column"
    gap="2"
    className={cn("mb-3", className)}
    {...props}
  />
));
CardHeader.displayName = "CardHeader";

export interface CardTitleProps
  extends React.HTMLAttributes<HTMLHeadingElement> {
  asChild?: boolean;
}

export const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ className, asChild = false, ...props }, ref) => {
    if (asChild) {
      return (
        <Slot
          ref={ref}
          className={cn("text-[1.125rem] font-semibold tracking-tight", className)}
          {...props}
        />
      );
    }
    return (
      <ThemeHeading
        ref={ref}
        as="h2"
        size="5"
        weight="bold"
        className={cn(className)}
        {...(props as React.ComponentProps<typeof ThemeHeading>)}
      />
    );
  },
);
CardTitle.displayName = "CardTitle";

export const CardDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={cn(className)} {...props}>
    <Text size="2" color="gray" as="div">
      {children}
    </Text>
  </div>
));
CardDescription.displayName = "CardDescription";

export const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn(className)} {...props} />
));
CardContent.displayName = "CardContent";

export const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <Flex
    ref={ref}
    align="center"
    className={cn("mt-4", className)}
    {...props}
  />
));
CardFooter.displayName = "CardFooter";

export { cardVariants };
