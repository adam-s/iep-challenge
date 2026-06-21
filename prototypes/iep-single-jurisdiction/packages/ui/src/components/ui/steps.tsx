import { CheckIcon, ChevronRightIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

// Steps — linear forward-only progression with reached / current /
// pending visual states. The current step gets accent fill; reached
// steps carry a check mark; pending steps render with hairline chrome.
// Chevrons between steps establish direction so the row reads as a
// pipeline rather than a row of tags.
//
// Lifted from the evaluation case-file pipeline strip — the second
// caller (ARD prep readiness in apps/web at the IEP version prep
// route) is the trigger for promoting it; the workshop owns the
// visual now.

export interface StepItem {
  label: string;
  /** Optional descriptor (e.g. "Mar 12" or "Tue 2pm"). */
  caption?: string;
}

export interface StepsProps extends React.HTMLAttributes<HTMLOListElement> {
  steps: ReadonlyArray<StepItem>;
  /** Zero-based index of the current step. Steps before are "reached." */
  currentIndex: number;
}

export const Steps = React.forwardRef<HTMLOListElement, StepsProps>(
  ({ steps, currentIndex, className, ...props }, ref) => {
    return (
      <ol
        ref={ref}
        className={cn(
          "flex flex-wrap items-center gap-x-1 gap-y-2",
          className,
        )}
        aria-label="Progression"
        {...props}
      >
        {steps.map((s, i) => {
          const reached = i < currentIndex;
          const current = i === currentIndex;
          const last = i === steps.length - 1;
          return (
            <React.Fragment key={`${i}-${s.label}`}>
              <li
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1 text-label",
                  current && "bg-status-info-surface text-status-info-fg",
                  reached && "text-fg-default",
                  !current && !reached && "text-fg-muted",
                )}
                aria-current={current ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full text-micro font-semibold tabular-nums",
                    reached &&
                      "bg-status-ok-surface text-status-ok-fg",
                    current && "bg-status-info-fg text-bg-surface",
                    !current &&
                      !reached &&
                      "border border-border-default text-fg-subtle",
                  )}
                  aria-hidden
                >
                  {reached ? (
                    <CheckIcon className="size-3" aria-hidden />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="flex flex-col">
                  <span className="font-medium">{s.label}</span>
                  {s.caption ? (
                    <span className="text-micro text-fg-subtle">
                      {s.caption}
                    </span>
                  ) : null}
                </span>
              </li>
              {last ? null : (
                <ChevronRightIcon
                  className="size-3.5 shrink-0 text-fg-subtle"
                  aria-hidden
                />
              )}
            </React.Fragment>
          );
        })}
      </ol>
    );
  },
);
Steps.displayName = "Steps";
