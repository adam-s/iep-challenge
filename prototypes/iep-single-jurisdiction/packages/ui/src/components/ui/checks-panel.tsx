import { CheckIcon, CircleIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";
import { Body } from "./typography";

// ChecksPanel — the canonical "N of M checks passing" surface.
// Lifted from the amendment-wizard sidebar pattern (Block 2) so the
// shape lands once in the workshop instead of being re-carved at every
// call site (REED editor, amendment scope checks, future readiness
// gates). Composes inside a Card body or stands alone as a sidebar.
//
// Each item is a pass-fail predicate; optional `reason` explains why a
// check is failing (the amendment-wizard's red-zone explanation, the
// REED's "still need a decision on academic" hint).

export interface CheckItem {
  label: string;
  ok: boolean;
  reason?: string;
}

export interface ChecksPanelProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  items: ReadonlyArray<CheckItem>;
  /** Optional override: "{passing}/{total}" rendered as the summary. */
  summary?: React.ReactNode;
}

export const ChecksPanel = React.forwardRef<HTMLDivElement, ChecksPanelProps>(
  ({ items, summary, className, ...props }, ref) => {
    const passing = items.filter((c) => c.ok).length;
    return (
      <div
        ref={ref}
        className={cn("flex flex-col gap-3", className)}
        {...props}
      >
        <Body muted className="text-label tabular-nums">
          {summary ?? `${passing} of ${items.length} passing`}
        </Body>
        <ul className="flex flex-col gap-2">
          {items.map((c, i) => (
            <li
              key={`${i}-${c.label}`}
              className="flex items-start gap-2 text-label"
            >
              {c.ok ? (
                <CheckIcon
                  className="mt-0.5 size-4 shrink-0 text-status-ok-fg"
                  aria-label="passing"
                />
              ) : (
                <CircleIcon
                  className="mt-0.5 size-4 shrink-0 text-fg-subtle"
                  aria-label="failing"
                />
              )}
              <span className="flex flex-col gap-0.5">
                <span className={c.ok ? "text-fg-default" : "text-fg-muted"}>
                  {c.label}
                </span>
                {!c.ok && c.reason ? (
                  <span className="text-fg-subtle">{c.reason}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  },
);
ChecksPanel.displayName = "ChecksPanel";
