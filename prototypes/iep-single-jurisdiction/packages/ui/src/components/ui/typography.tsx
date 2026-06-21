import { Heading as ThemeHeading, Text } from "@radix-ui/themes";
import * as React from "react";
import { cn } from "../../lib/cn";

// Typography primitives, rendered via Radix Themes <Heading> + <Text>.
// Keep the @iep/ui API (Heading/Body/Caption/Micro/Eyebrow/TextLabel) so
// call sites don't churn; Themes owns weight, color scales, and density.

type Numeric = { numeric?: boolean };
const numericClasses = "[font-variant-numeric:tabular-nums]";

// --- Heading -----------------------------------------------------------

// Editorial Minimalism wants a real size jump from h1 to h2 — the AI
// default flattens them. Themes size 9 (~48px) gives the Linear-grade
// hero presence; h2 stays at size 6 so section headers don't compete.
const HEADING_BY_LEVEL = {
  1: { as: "h1", size: "9" },
  2: { as: "h2", size: "6" },
  3: { as: "h3", size: "4" },
  4: { as: "h4", size: "3" },
} as const;

export type HeadingLevel = keyof typeof HEADING_BY_LEVEL;

export type HeadingProps = Numeric &
  Omit<React.ComponentProps<typeof ThemeHeading>, "as" | "size"> & {
    level: HeadingLevel;
  };

export const Heading = React.forwardRef<HTMLHeadingElement, HeadingProps>(
  ({ level, numeric, className, ...rest }, ref) => {
    const cfg = HEADING_BY_LEVEL[level];
    return (
      <ThemeHeading
        ref={ref}
        as={cfg.as}
        size={cfg.size}
        weight="bold"
        className={cn(numeric && numericClasses, className)}
        {...rest}
      />
    );
  },
);
Heading.displayName = "Heading";

// --- Body --------------------------------------------------------------

export type BodyProps = Numeric &
  Omit<React.ComponentProps<typeof Text>, "size"> & {
    muted?: boolean;
    as?: "p" | "span" | "div" | "label";
  };

export const Body = React.forwardRef<HTMLElement, BodyProps>(
  ({ muted, numeric, as = "p", className, ...rest }, ref) => (
    <Text
      // The Themes <Text> `as` prop has a discriminated-union signature
      // (each `as` literal narrows other props). We accept four `as`
      // values from callers and fall through to the runtime — Themes
      // accepts the same strings, just with stricter compile-time
      // narrowing than the caller can usefully provide.
      ref={ref as React.Ref<never>}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      as={as as any}
      size="3"
      color={muted ? "gray" : undefined}
      className={cn(numeric && numericClasses, className)}
      {...rest}
    />
  ),
);
Body.displayName = "Body";

// --- Caption -----------------------------------------------------------

export type CaptionProps = Numeric &
  Omit<React.ComponentProps<typeof Text>, "size" | "as"> & {
    as?: "p" | "span" | "div" | "label";
  };

export const Caption = React.forwardRef<HTMLElement, CaptionProps>(
  ({ numeric, as = "span", className, ...rest }, ref) => (
    <Text
      // The Themes <Text> `as` prop has a discriminated-union signature
      // (each `as` literal narrows other props). We accept four `as`
      // values from callers and fall through to the runtime — Themes
      // accepts the same strings, just with stricter compile-time
      // narrowing than the caller can usefully provide.
      ref={ref as React.Ref<never>}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      as={as as any}
      size="2"
      color="gray"
      className={cn(numeric && numericClasses, className)}
      {...rest}
    />
  ),
);
Caption.displayName = "Caption";

// --- Micro -------------------------------------------------------------

export type MicroProps = Numeric &
  Omit<React.ComponentProps<typeof Text>, "size" | "as"> & {
    as?: "p" | "span" | "div" | "label";
  };

export const Micro = React.forwardRef<HTMLElement, MicroProps>(
  ({ numeric, as = "span", className, ...rest }, ref) => (
    <Text
      // The Themes <Text> `as` prop has a discriminated-union signature
      // (each `as` literal narrows other props). We accept four `as`
      // values from callers and fall through to the runtime — Themes
      // accepts the same strings, just with stricter compile-time
      // narrowing than the caller can usefully provide.
      ref={ref as React.Ref<never>}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      as={as as any}
      size="1"
      color="gray"
      className={cn(numeric && numericClasses, className)}
      {...rest}
    />
  ),
);
Micro.displayName = "Micro";

// --- Eyebrow -----------------------------------------------------------

export type EyebrowProps = Omit<
  React.ComponentProps<typeof Text>,
  "size" | "as"
>;

export const Eyebrow = React.forwardRef<HTMLElement, EyebrowProps>(
  ({ className, ...rest }, ref) => (
    <Text
      ref={ref as React.Ref<never>}
      as="span"
      size="1"
      weight="medium"
      color="gray"
      className={cn("uppercase tracking-wider", className)}
      {...rest}
    />
  ),
);
Eyebrow.displayName = "Eyebrow";

// --- TextLabel ---------------------------------------------------------

export type TextLabelProps = Omit<
  React.ComponentProps<typeof Text>,
  "size" | "as"
>;

export const TextLabel = React.forwardRef<HTMLElement, TextLabelProps>(
  ({ className, ...rest }, ref) => (
    <Text
      ref={ref as React.Ref<never>}
      as="span"
      size="2"
      weight="medium"
      className={cn(className)}
      {...rest}
    />
  ),
);
TextLabel.displayName = "TextLabel";
