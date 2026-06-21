import * as React from "react";
import { cn } from "../../lib/cn";

// Native-checkbox primitive. Thin wrapper so apps don't have to drop
// raw <input> (which the boundary grep test forbids). For now it's a
// styled native checkbox; promotes to a Radix-based variant when a
// checked-tri-state or animated indicator is needed.
export type CheckboxProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      type="checkbox"
      className={cn(
        "size-4 cursor-pointer rounded-sm border border-border-default accent-primary disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Checkbox.displayName = "Checkbox";
