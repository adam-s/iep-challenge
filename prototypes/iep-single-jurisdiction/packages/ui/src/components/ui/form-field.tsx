import * as React from "react";
import { cn } from "../../lib/cn";
import { Label } from "./label";

// Minimal field composition: stacked label + input/select + optional
// hint or error message. Not a Form provider — just enough scaffolding
// that callers don't reinvent label/input spacing.

export interface FormFieldProps extends React.HTMLAttributes<HTMLDivElement> {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
}

export const FormField = React.forwardRef<HTMLDivElement, FormFieldProps>(
  ({ className, label, htmlFor, hint, error, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex flex-col gap-2", className)}
      {...props}
    >
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-micro text-status-overdue-fg">{error}</p>
      ) : hint ? (
        <p className="text-micro text-fg-muted">{hint}</p>
      ) : null}
    </div>
  ),
);
FormField.displayName = "FormField";
