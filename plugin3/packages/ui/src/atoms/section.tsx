/**
 * Section + SectionLabel — DOMAIN atoms (ours), composed from a div + our
 * typography tokens. Neither shadcn nor Kibo ships them.
 *
 * SectionLabel is the ONE uppercase micro-label for every structural role: a card's
 * sub-section header, a field term, a table axis. (Distinct from the legacy
 * `Eyebrow` primitive, which is inline-style `--ui-*` and off our current tokens.)
 * Section pairs that label with its content and an optional top divider — the
 * titled sub-block that lives inside a Card body.
 */
import { type ReactNode } from "react";
import { cn } from "../lib/cn.js";

export function SectionLabel(props: { readonly children: ReactNode; readonly className?: string }) {
  return (
    <p data-component="section-label" className={cn("text-xs font-semibold uppercase tracking-wide text-muted-foreground", props.className)}>
      {props.children}
    </p>
  );
}

export function Section(props: {
  readonly label?: ReactNode;
  readonly children: ReactNode;
  /** A hairline top rule + padding, to separate stacked sections. */
  readonly divided?: boolean;
  /** Positioning/sizing only. */
  readonly className?: string;
}) {
  return (
    <div data-component="section" className={cn("grid gap-1.5", props.divided ? "border-t pt-3" : null, props.className)}>
      {props.label != null ? <SectionLabel>{props.label}</SectionLabel> : null}
      {props.children}
    </div>
  );
}
