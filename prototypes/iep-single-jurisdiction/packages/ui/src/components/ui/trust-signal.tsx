import { CheckCircle2Icon } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

// Terminal-state block — what to render *instead of* an empty card
// when there's nothing to act on. Lifted from
// prototypes/iep-case-management/src/components/primitives/TrustSignal.tsx.
// Different shape from CareGapCard on purpose: a care gap is a
// verb-bearing row; the trust signal is a destination.
export interface TrustSignalProps {
  // Lead with the win — e.g. "All caught up." Keep ≤ 6 words.
  headline: string;
  // Roster size / context so the surface doesn't look empty for the
  // wrong reason.
  detail?: string;
  // Optional "last check {time}" footer; rendered as a separate line.
  asOf?: string;
  className?: string;
}

export function TrustSignal({
  headline,
  detail,
  asOf,
  className,
}: TrustSignalProps): React.ReactNode {
  return (
    <section
      data-trust-signal
      aria-label="All clear"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-status-ok-border bg-status-ok-surface p-4",
        className,
      )}
    >
      <CheckCircle2Icon
        className="mt-1 size-5 shrink-0 text-status-ok-fg"
        aria-hidden
      />
      <div className="flex-1">
        <p className="text-body font-medium text-status-ok-fg">{headline}</p>
        {detail ? (
          <p className="text-label text-status-ok-fg/80">{detail}</p>
        ) : null}
        {asOf ? (
          <p className="text-micro text-status-ok-fg/70">Last check · {asOf}</p>
        ) : null}
      </div>
    </section>
  );
}
