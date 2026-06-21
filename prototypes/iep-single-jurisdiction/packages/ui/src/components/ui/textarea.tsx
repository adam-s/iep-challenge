import * as React from "react";
import { cn } from "../../lib/cn";

// Multi-line text input. Same token scheme as Input — promoted now
// because the goal-edit form has 5+ long-text fields and 5 inline
// <textarea> spikes is exactly the variant-spike pattern the
// design-consistency review flags.
export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, rows, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows ?? 3}
        className={cn(
          "flex w-full min-w-0 rounded-md border border-border-default bg-bg-surface px-3 py-2 text-body text-fg-default outline-none transition-[color,box-shadow]",
          "placeholder:text-fg-subtle",
          "focus-visible:border-ring-focus focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-canvas",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "resize-y",
          className,
        )}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";
