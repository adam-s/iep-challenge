import * as React from "react";
import { cn } from "../../lib/cn";

// "Label + value" row primitive. Multiple callers in apps/web (role
// detail, IEP detail) had each inlined a local copy with different
// widths — this primitive promotes the pattern and pins one column
// width.
//
// Use inside Card / CardContent for description-style fact lists.
// Not a <dl>/<dt>/<dd> pair because the value often contains
// interactive elements (badges, code, links); kept as flex rows.
export interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  label: React.ReactNode;
}

export const Field = React.forwardRef<HTMLDivElement, FieldProps>(
  ({ className, label, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex items-baseline gap-3", className)}
      {...props}
    >
      <span className="w-32 shrink-0 text-label font-medium uppercase tracking-wide text-fg-subtle">
        {label}
      </span>
      <span className="text-body text-fg-default">{children}</span>
    </div>
  ),
);
Field.displayName = "Field";
