import { CheckCircle2Icon } from "lucide-react";

export type TrustSignalProps = {
  /** Lead with the win — e.g. "All caught up." Keep ≤ 6 words. */
  headline: string;
  /** Roster size / context so the surface doesn't look empty for the wrong reason. */
  detail?: string;
  /** Optional "last check {time}" footer; rendered as a separate line. */
  asOf?: string;
};

/**
 * Terminal-state block — what to render *instead of* a placeholder care-gap
 * card when there's nothing to act on. Different shape from CareGapCard on
 * purpose: a care gap is a verb-bearing row; the trust signal is a
 * destination. Apple Reminders / OneMedical "empty list is a destination."
 */
export function TrustSignal({ headline, detail, asOf }: TrustSignalProps) {
  return (
    <section
      data-trust-signal
      aria-label="All clear"
      className="flex items-start gap-3 rounded-lg border border-status-ok-border bg-status-ok-surface p-4"
    >
      <CheckCircle2Icon
        className="mt-0.5 size-5 shrink-0 text-status-ok-fg"
        aria-hidden
      />
      <div className="flex-1 space-y-0.5">
        <p className="text-body font-medium text-status-ok-fg">{headline}</p>
        {detail ? (
          <p className="text-label text-status-ok-fg/80">{detail}</p>
        ) : null}
        {asOf ? (
          <p className="font-numeric text-micro text-status-ok-fg/70">
            Last check · {asOf}
          </p>
        ) : null}
      </div>
    </section>
  );
}
