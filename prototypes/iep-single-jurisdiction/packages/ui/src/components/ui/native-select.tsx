import * as React from "react";
import { cn } from "../../lib/cn";

// Native <select> wrapped with the canonical token-based styling.
// Distinct from the Radix-based `Select` primitive: this one renders
// an actual native element, which means it submits via plain GET/POST
// forms (URL search params, server-action FormData) without a client
// event hook. Use it for filter forms; use Radix `Select` for
// rich-control client-state pickers.
export type NativeSelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export const NativeSelect = React.forwardRef<
  HTMLSelectElement,
  NativeSelectProps
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "h-10 w-full min-w-0 rounded-md border border-border-default bg-bg-surface px-3 text-body text-fg-default outline-none",
      "focus-visible:border-ring-focus focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-canvas",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
NativeSelect.displayName = "NativeSelect";
