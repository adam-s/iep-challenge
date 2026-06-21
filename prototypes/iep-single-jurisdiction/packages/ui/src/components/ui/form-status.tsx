import * as React from "react";
import { cn } from "../../lib/cn";

// Inline form status message that announces to screen readers via
// role="alert" (errors) or role="status" (success). Renders nothing
// when message is falsy.
//
// Replaces the seven-place repetition of:
//   <Body className="text-label text-status-overdue-fg">{state.error}</Body>
// across the discipline / evaluations / amendments forms — the user-
// audible parity is the load-bearing piece, not the visual tint.
export interface FormStatusProps {
  tone: "error" | "ok";
  message?: string | null;
  className?: string;
}

export const FormStatus = React.forwardRef<HTMLParagraphElement, FormStatusProps>(
  ({ tone, message, className }, ref) => {
    if (!message) return null;
    const role = tone === "error" ? "alert" : "status";
    const tint =
      tone === "error" ? "text-status-overdue-fg" : "text-status-ok-fg";
    return (
      <p
        ref={ref}
        role={role}
        aria-live={tone === "error" ? "assertive" : "polite"}
        className={cn("text-label", tint, className)}
      >
        {message}
      </p>
    );
  },
);
FormStatus.displayName = "FormStatus";
