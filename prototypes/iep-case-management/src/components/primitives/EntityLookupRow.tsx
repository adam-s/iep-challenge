import { RowFrame, type RowStatus } from "./RowFrame";
import type { StatusPillTone } from "./StatusPill";

/**
 * EntityLookupRow — roster / search-result adapter.
 *
 * Thin adapter over RowFrame. The pill is gone; plan posture flows into the
 * status dot + time/state slot. Two-line "name on top, details under" is
 * gone; the row uses the same single-line subject + caption stack as every
 * other row in the app.
 *
 * Slot mapping:
 *   status     — plan posture (active = ok, evaluation in progress = info,
 *                inactive = neutral; a flagged identity-safety concern would
 *                escalate to warning/overdue)
 *   subject    — preferred name
 *   context    — disambiguators: grade · school (joined by ·)
 *   timeState  — plan state / posture label (e.g. "Active IEP")
 *   action     — defaults to "Open"
 */

const TONE_TO_STATUS: Record<StatusPillTone, RowStatus> = {
  critical: "overdue",
  warning: "warning",
  ready: "info",
  passing: "ok",
  neutral: "neutral",
};

export interface EntityLookupRowProps {
  name: string;
  /** Identity context: grade, school, etc. Joined with · into a Caption line. */
  details?: string[];
  /** Posture label (e.g. "Active IEP", "Pending evaluation"). Lives in the
   *  time/state slot — no more rounded pill on rosters. */
  statusLabel?: string;
  statusTone?: StatusPillTone;
  href: string;
  actionLabel?: string;
  className?: string;
}

export function EntityLookupRow({
  name,
  details = [],
  statusLabel,
  statusTone = "neutral",
  href,
  actionLabel,
  className,
}: EntityLookupRowProps) {
  return (
    <RowFrame
      status={TONE_TO_STATUS[statusTone]}
      subject={name}
      context={details.length > 0 ? details.join(" · ") : undefined}
      timeState={statusLabel}
      href={href}
      actionLabel={actionLabel}
      className={className}
    />
  );
}
