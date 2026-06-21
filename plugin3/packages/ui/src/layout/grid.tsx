/**
 * Grid / GridColumn — a 12-column responsive layout primitive (Primer-Brand-style).
 * NEITHER shadcn nor Kibo ships a layout grid; both do layout via Tailwind grid
 * utilities. This is the sanctioned "build what neither ships, from primitives"
 * case — structure, not design. Built on Tailwind `grid-cols-12`.
 *
 * Span classes are LITERAL strings (a lookup map, not template-built) so the
 * Tailwind scanner generates them — Tailwind can't purge dynamic `col-span-*`.
 */
import * as React from "react";
import { cn } from "../lib/cn.js";

const GAP = { none: "gap-0", sm: "gap-2", md: "gap-4", lg: "gap-6", xl: "gap-8" } as const;

export type GridProps = React.HTMLAttributes<HTMLDivElement> & {
  readonly gap?: keyof typeof GAP;
};

export function Grid({ gap = "lg", className, ...props }: GridProps) {
  return <div className={cn("grid grid-cols-12", GAP[gap], className)} {...props} />;
}

// Literal maps so Tailwind's @source scan generates every span class.
const SPAN: Record<number, string> = {
  1: "col-span-1", 2: "col-span-2", 3: "col-span-3", 4: "col-span-4",
  5: "col-span-5", 6: "col-span-6", 7: "col-span-7", 8: "col-span-8",
  9: "col-span-9", 10: "col-span-10", 11: "col-span-11", 12: "col-span-12",
};
const MD_SPAN: Record<number, string> = {
  1: "md:col-span-1", 2: "md:col-span-2", 3: "md:col-span-3", 4: "md:col-span-4",
  5: "md:col-span-5", 6: "md:col-span-6", 7: "md:col-span-7", 8: "md:col-span-8",
  9: "md:col-span-9", 10: "md:col-span-10", 11: "md:col-span-11", 12: "md:col-span-12",
};

/** A span is a base column count, or `{ base, md }` for one responsive breakpoint. */
export type GridSpan = number | { readonly base?: number; readonly md?: number };

export type GridColumnProps = React.HTMLAttributes<HTMLDivElement> & {
  readonly span?: GridSpan;
};

export function GridColumn({ span = 12, className, ...props }: GridColumnProps) {
  const base = typeof span === "number" ? span : span.base ?? 12;
  const md = typeof span === "object" ? span.md : undefined;
  return <div className={cn(SPAN[base], md ? MD_SPAN[md] : undefined, className)} {...props} />;
}
