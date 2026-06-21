import { TONE_TO_STATUS, type ActionRowTone } from "./action-row";
import { RowFrame, type RowLinkComponent } from "./row-frame";

/**
 * EntityLookupRow — roster / search-result adapter.
 * Lifted from prototypes/iep-case-management/src/components/primitives/EntityLookupRow.tsx.
 *
 * Thin adapter over RowFrame. The pill is gone; plan posture flows
 * into the status dot + time/state slot. Two-line "name on top,
 * details under" is also gone; the row uses the same single-line
 * subject + caption stack as every other row in the app.
 */

export interface EntityLookupRowProps {
  name: string;
  /** Identity context — joined with " · " into a Caption line. */
  details?: string[];
  /** Posture label (e.g. "Active IEP", "Pending evaluation"). Lives in
   *  the time/state slot — no more rounded pill on rosters. */
  statusLabel?: string;
  statusTone?: ActionRowTone;
  href: string;
  actionLabel?: string;
  className?: string;
  linkComponent?: RowLinkComponent;
}

export function EntityLookupRow({
  name,
  details = [],
  statusLabel,
  statusTone = "neutral",
  href,
  actionLabel,
  className,
  linkComponent,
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
      linkComponent={linkComponent}
    />
  );
}
