import * as React from "react";
import { cn } from "../lib/cn";

// KindChip — small hairline-bordered tag that names the *kind* of thread
// a row represents ("1:1", "Plan team", "Eval team", "District", etc.).
//
// Sibling of AudiencePill but lower-weight. The audience pill carries
// semantic color because it answers "who can see this" (a rights
// question — meaningful even at a glance). KindChip answers "what kind
// of conversation is this" — useful but not status-loaded, so it stays
// neutral: hairline border, muted foreground, muted-surface background.
// Visual register matches the deadline-triage cell eyebrow + the inline
// chips in the messaging-row chrome (uppercase micro, tabular sizing).
//
// Primarily consumed by FeedRow's `kindChip` slot. Callers can also drop
// it inline alongside other row metadata if a surface needs a kind
// indicator without the full FeedRow primitive.

export interface KindChipProps {
  /**
   * Short label — keep it to one or two words. Convention: title case
   * ("1:1", "Plan team", "Eval team", "District"). The chip uppercases
   * the rendering itself.
   */
  children: React.ReactNode;
  className?: string;
}

export function KindChip({ children, className }: KindChipProps) {
  return (
    <span
      data-kind-chip=""
      className={cn(
        "inline-flex items-center rounded-md border border-border-hairline bg-bg-surface-muted",
        "px-1.5 py-0.5 text-micro font-medium uppercase tracking-wider text-fg-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}
