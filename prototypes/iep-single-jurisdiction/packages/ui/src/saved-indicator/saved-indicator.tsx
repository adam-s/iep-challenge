import { CheckIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../lib/cn";

// Single-shape "save confirmed" glyph. Lifted from 20+ inline call sites
// that hand-rolled `<span style={{ color: "#1f6b3a" }}>✓ Saved.</span>`
// after a server-action redirect or useActionState success branch.
//
// Visual rule: muted, small (icon size 12, strokeWidth 2), green token
// (`text-status-ok-fg`) inline with the surrounding text. No animation —
// presence/absence is the signal; flicker reads as anxiety on a surface
// a teacher or parent is trying to trust.
//
// Two variants:
//   "inline" (default) — a small chip alongside other content (drops
//   straight into the existing FormFeedback() span position).
//   "banner" — a dedicated row with a calm tinted background; replaces
//   the post-redirect "Done." blocks that pages currently roll by hand.
//
// Variant labels ("Goal saved.", "Recorded.", "Signed.") pass through
// `label`; default is "Saved".

export type SavedIndicatorVariant = "inline" | "banner";

export interface SavedIndicatorProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  // Optional caption to the right of the check. Omit for icon-only.
  label?: string;
  // Inline = small chip inline with text (default).
  // Banner = dedicated row with calm bg, for post-redirect confirmation.
  variant?: SavedIndicatorVariant;
  // Optional trailing slot — multi-line follow-up copy that sits below
  // the label on banners. Ignored on inline variant.
  children?: React.ReactNode;
}

export function SavedIndicator({
  label = "Saved",
  variant = "inline",
  className,
  children,
  ...rest
}: SavedIndicatorProps): React.ReactElement {
  if (variant === "banner") {
    return (
      <div
        className={cn(
          "flex flex-col gap-1 rounded-md border border-status-ok-border bg-status-ok-surface px-3 py-2 text-label text-status-ok-fg",
          className,
        )}
        // Reuse the span-prop bag for divs at the type system level —
        // HTMLAttributes is structurally identical for our usage.
        {...(rest as React.HTMLAttributes<HTMLDivElement>)}
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <CheckIcon
            size={12}
            strokeWidth={2}
            className="shrink-0"
            aria-hidden
          />
          {label}
        </span>
        {children ? (
          <span className="text-status-ok-fg/80">{children}</span>
        ) : null}
      </div>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium text-status-ok-fg",
        className,
      )}
      {...rest}
    >
      <CheckIcon
        size={12}
        strokeWidth={2}
        className="shrink-0"
        aria-hidden
      />
      {label}
    </span>
  );
}
