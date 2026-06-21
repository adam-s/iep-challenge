import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/cn";

// Inline status callout — the small bordered tint that pages have been
// hand-rolling as `rounded-md border border-status-{tone}-border
// bg-status-{tone}-surface ...`. Now lives in the workshop so the four
// existing callers (pwn-drafter, amendment-wizard, rsvp-form, discipline
// case-file) and any future room can pull the same gate.
//
// `intent` shape mirrors Badge so a row can render <Badge intent="warning">
// alongside a <Callout intent="warning"> without translation.

const calloutVariants = cva(
  "flex flex-col gap-1 rounded-md border px-3 py-2 text-label",
  {
    variants: {
      intent: {
        neutral:
          "border-border-hairline bg-bg-surface text-fg-default",
        muted:
          "border-border-hairline bg-bg-muted/30 text-fg-default",
        info:
          "border-status-info-border bg-status-info-surface text-status-info-fg",
        warning:
          "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
        destructive:
          "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
        ok:
          "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
      },
    },
    defaultVariants: { intent: "neutral" },
  },
);

export type CalloutIntent = NonNullable<
  VariantProps<typeof calloutVariants>["intent"]
>;

export interface CalloutProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof calloutVariants> {}

export const Callout = React.forwardRef<HTMLDivElement, CalloutProps>(
  ({ className, intent, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(calloutVariants({ intent }), className)}
      {...props}
    />
  ),
);
Callout.displayName = "Callout";

export { calloutVariants };
