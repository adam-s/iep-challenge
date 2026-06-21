import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Num — a numeric value with aligned digits (counts, scores, %, money, IDs).
// Monospace IS tabular, so `tabular-nums` is owned here and never re-stated at the
// call site (same rule as Timestamp). Owns the numeric treatment; `className`
// positions only. Three tiers, by role:
//   value (default) — an inline figure in content: font-mono, inherits size+colour
//   meta            — a receding count/metric in a row or cell: text-label, muted
//   stat            — a big metric on a stat card: text-title, semibold
//   hero            — the single headline figure on a dashboard tile: text-hero,
//                     semibold, tight tracking. The biggest number on the surface.
//
// NOT a Num: a date/time is a Timestamp (its own grammar), and a number that reads
// as prose ("three goals") stays prose. Money is a Num with a "$" inside it.
const NUM_VARIANT = {
  value: "font-mono tabular-nums",
  meta: "font-mono tabular-nums text-label text-muted-foreground",
  stat: "font-mono tabular-nums text-title font-semibold text-foreground",
  hero: "font-mono tabular-nums text-hero font-semibold tracking-tight text-foreground",
} as const;

export type NumVariant = keyof typeof NUM_VARIANT;

export function Num({
  children,
  variant = "value",
  className,
}: {
  children: ReactNode;
  variant?: NumVariant;
  className?: string;
}) {
  return (
    <span
      data-component="number"
      data-variant={variant}
      className={cn(NUM_VARIANT[variant], className)}
    >
      {children}
    </span>
  );
}
