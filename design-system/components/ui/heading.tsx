import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Heading — the single title atom. Three tiers, chosen by ROLE not by guess
// (derived from the app's own distribution):
//   page    — the one hero title of a surface           (defaults to <h1>)
//   section — a block title within the page             (defaults to <h2>)
//   card    — a title inside a card or list item         (defaults to <h3>)
//
// It owns size · weight · tracking · colour. `className` positions only (mt-*,
// max-w-*, leading-*, or an icon via inline-flex) — never restyles the type.
// `as` overrides the element when nesting demands a different level than the
// visual tier (a section-looking title that is semantically an h3).
//
// NOT a heading: a big `font-mono tabular-nums` figure is a Number, not a title;
// avatar initials that happen to use a title size are the Avatar's own render. A
// page title that is a person's *name* is still a Heading here — Heading renders
// the title words; PersonName is the inline identity render inside rows/bylines.
// Exported so molecules that render a title slot on a non-heading element
// (CardTitle's div) consume the SAME recipe instead of declaring a sixth one.
export const HEADING_VARIANT = {
  page: "text-hero font-semibold tracking-tight text-foreground",
  section: "text-title font-semibold tracking-tight text-foreground",
  card: "text-body font-semibold text-foreground",
} as const;

const DEFAULT_TAG = { page: "h1", section: "h2", card: "h3" } as const;

export type HeadingVariant = keyof typeof HEADING_VARIANT;

export function Heading({
  children,
  variant = "section",
  as,
  className,
}: {
  children: ReactNode;
  variant?: HeadingVariant;
  as?: "h1" | "h2" | "h3" | "h4";
  className?: string;
}) {
  const Tag = as ?? DEFAULT_TAG[variant];
  return (
    <Tag
      data-component="heading"
      data-variant={variant}
      className={cn(HEADING_VARIANT[variant], className)}
    >
      {children}
    </Tag>
  );
}
